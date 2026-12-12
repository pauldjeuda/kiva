import { audit, Ctx, getUserKey, loginHash, openLogin } from './core.js';
import { newId, newToken, open, seal, sha256 } from './security.js';

/** Types d'entités par catégorie de données (suppression sélective, 5.4.3). */
export const CATEGORY_TYPES: Record<string, string[]> = {
  cycle: ['period_day', 'daily', 'cycle_settings'],
  grossesse: ['pregnancy', 'preg_journal', 'rdv', 'question', 'measure', 'checklist', 'birth_plan', 'parcours'],
  notes: ['note', 'preg_journal', 'measure'],
};
export async function eraseCategory(ctx: Ctx, pseudoId: string, category: string) {
  await ctx.db.asUser(pseudoId, async (q) => {
    if (category === 'all-synced') { await q('DELETE FROM sync_entities'); await q('DELETE FROM sync_ops'); return; }
    await q('DELETE FROM sync_entities WHERE etype = ANY($1::text[])', [CATEGORY_TYPES[category] ?? []]);
  });
}

/** Suppression : immédiate (clé détruite = données illisibles, sauvegardes comprises) ou après rétractation (SEC-041/042). */
export async function requestDeletion(ctx: Ctx, accountId: string, pseudoId: string, mode: 'now' | 'grace') {
  await ctx.db.query('UPDATE sessions SET revoked_at = now() WHERE account_id = $1 AND revoked_at IS NULL', [accountId]);
  if (mode === 'now') { await purgeAccount(ctx, accountId, pseudoId); return { state: 'deleted' as const }; }
  await ctx.db.query("UPDATE accounts SET status = 'deletion_requested', deletion_at = now() + ($2 || ' days')::interval WHERE id = $1", [accountId, String(ctx.config.deletionGraceDays)]);
  const r = await ctx.db.query<{ deletion_at: string }>('SELECT deletion_at FROM accounts WHERE id = $1', [accountId]);
  return { state: 'deletion_requested' as const, deletionAt: r[0].deletion_at };
}
export async function cancelDeletion(ctx: Ctx, accountId: string) {
  await ctx.db.query("UPDATE accounts SET status = 'active', deletion_at = NULL WHERE id = $1 AND status = 'deletion_requested'", [accountId]);
  return { ok: true };
}
export async function purgeAccount(ctx: Ctx, accountId: string, pseudoId: string) {
  await ctx.db.asUser(pseudoId, async (q) => { await q('DELETE FROM sync_entities'); await q('DELETE FROM sync_ops'); });
  await ctx.db.tx(async (q) => {
    await q('DELETE FROM export_files WHERE account_id = $1', [accountId]);
    await q('DELETE FROM tasks WHERE account_id = $1', [accountId]);
    await q('DELETE FROM user_keys WHERE account_id = $1', [accountId]); // effacement cryptographique
    await q('DELETE FROM accounts WHERE id = $1', [accountId]); // cascade : appareils, sessions, jetons
  });
  await audit(ctx.db, null, 'account_purged', null); // sans identifiant : aucune donnée personnelle dans l'audit
}

/** Export complet lisible et portable, chiffré avec la clé de la personne (MED-004). */
export async function runExport(ctx: Ctx, taskId: string) {
  const t = (await ctx.db.query<{ account_id: string }>("SELECT account_id FROM tasks WHERE id = $1 AND state = 'pending'", [taskId]))[0]; if (!t) return;
  try {
    const a = (await ctx.db.query<{ pseudo_id: string; login_enc: string; kind: string; age_band: string | null; created_at: string }>('SELECT pseudo_id, login_enc, kind, age_band, created_at FROM accounts WHERE id = $1', [t.account_id]))[0];
    const dek = await getUserKey(ctx, t.account_id); if (!dek) throw new Error('clé détruite');
    const entities = await ctx.db.asUser(a.pseudo_id, (q) => q<{ etype: string; eid: string; version: number; deleted_at: string | null; data_enc: string | null; updated_at: string }>('SELECT etype, eid, version, deleted_at, data_enc, updated_at FROM sync_entities ORDER BY etype, eid'));
    const consents = await ctx.db.query('SELECT type, notice_version, choice, granted_at, withdrawn_at FROM consents WHERE account_id = $1 ORDER BY granted_at', [t.account_id]);
    const devices = await ctx.db.query('SELECT label, platform, last_active FROM devices WHERE account_id = $1', [t.account_id]);
    const data = { exportedAt: new Date().toISOString(), account: { identifier: openLogin(ctx, a.login_enc), kind: a.kind, ageBand: a.age_band, createdAt: a.created_at }, consents, devices,
      data: entities.filter((e) => !e.deleted_at && e.data_enc).map((e) => ({ type: e.etype, id: e.eid, version: e.version, updatedAt: e.updated_at, content: JSON.parse(open(e.data_enc!, dek, `${a.pseudo_id}:${e.etype}:${e.eid}`).toString('utf8')) })) };
    const token = newToken(); const fid = newId();
    await ctx.db.query("INSERT INTO export_files (id, account_id, data_enc, token_hash, expires_at) VALUES ($1,$2,$3,$4, now() + ($5 || ' days')::interval)", [fid, t.account_id, seal(JSON.stringify(data), dek, t.account_id), sha256(token), String(ctx.config.exportLinkDays)]);
    await ctx.db.query("UPDATE tasks SET state = 'done', result_id = $2 WHERE id = $1", [taskId, seal(token, dek, 'tok')]);
    await ctx.db.query("UPDATE rights_requests SET status = 'done', closed_at = now() WHERE account_id = $1 AND type = 'export' AND status = 'open'", [t.account_id]);
  } catch { await ctx.db.query("UPDATE tasks SET state = 'failed' WHERE id = $1", [taskId]); }
}

/** Tâches périodiques : suppressions arrivées à échéance, comptes inactifs, durées de conservation (SEC-040, 6.8.1). */
export async function runRetention(ctx: Ctx) {
  const due = await ctx.db.query<{ id: string; pseudo_id: string }>("SELECT id, pseudo_id FROM accounts WHERE status = 'deletion_requested' AND deletion_at <= now()");
  for (const a of due) await purgeAccount(ctx, a.id, a.pseudo_id);
  // comptes inactifs depuis 24 mois : message neutre, puis suppression après un mois sans réponse
  const inactive = await ctx.db.query<{ id: string; login_enc: string; kind: 'email' | 'phone' }>("SELECT id, login_enc, kind FROM accounts WHERE status = 'active' AND last_active < CURRENT_DATE - interval '24 months' AND inactivity_notice_at IS NULL");
  for (const a of inactive) { await ctx.mailer.sendNotice(openLogin(ctx, a.login_enc), a.kind, 'KIVA : votre compte est inactif depuis longtemps. Ouvrez l\'application pour le conserver, sinon il sera supprimé dans un mois.').catch(() => undefined); await ctx.db.query('UPDATE accounts SET inactivity_notice_at = now() WHERE id = $1', [a.id]); }
  const expired = await ctx.db.query<{ id: string; pseudo_id: string }>("SELECT id, pseudo_id FROM accounts WHERE status = 'active' AND inactivity_notice_at < now() - interval '1 month' AND last_active < CURRENT_DATE - interval '24 months'");
  for (const a of expired) await purgeAccount(ctx, a.id, a.pseudo_id);
  await ctx.db.query("DELETE FROM otp_codes WHERE expires_at < now() - interval '1 day'");
  await ctx.db.query("DELETE FROM export_files WHERE expires_at < now() OR used_at < now() - interval '1 day'");
  await ctx.db.query("DELETE FROM sessions WHERE revoked_at < now() - interval '30 days' OR expires_at < now() - interval '30 days'");
  await ctx.db.query("DELETE FROM audit_log WHERE at < now() - interval '12 months'").catch(() => undefined);
  await ctx.db.query("DELETE FROM analytics_events WHERE day < CURRENT_DATE - 365");
  void loginHash;
  return { purged: due.length + expired.length };
}
