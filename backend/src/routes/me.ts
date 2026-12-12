import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { rl, audit, CONSENT_TYPES, currentConsents, HttpError, openLogin, type Ctx } from '../lib/core.js';
import { authenticateUser } from '../lib/auth.js';
import { newId, otp, sha256, verifyPassword } from '../lib/security.js';
import { identifierKind } from '../lib/security.js';
import { eraseCategory, requestDeletion, cancelDeletion, runExport } from '../lib/jobs.js';

export async function meRoutes(app: FastifyInstance, ctx: Ctx) {
  const { db } = ctx;
  const pre = { preHandler: async (req: Parameters<typeof authenticateUser>[1]) => { req.user = await authenticateUser(ctx, req); } };
  const preAny = { preHandler: async (req: Parameters<typeof authenticateUser>[1]) => { req.user = await authenticateUser(ctx, req, { allowPendingDeletion: true }); } };
  const acct = async (id: string) => (await db.query<{ id: string; kind: string; age_band: string | null; lang: string; status: string; created_at: string; deletion_at: string | null; login_enc: string }>('SELECT id, kind, age_band, lang, status, created_at, deletion_at, login_enc FROM accounts WHERE id = $1', [id]))[0];

  /** GET/PATCH /v1/me — profil minimal. */
  app.get('/me', preAny, async (req) => { const a = await acct(req.user!.accountId); return { id: a.id, identifier: openLogin(ctx, a.login_enc), kind: a.kind, ageBand: a.age_band, lang: a.lang, status: a.status, deletionAt: a.deletion_at, createdAt: a.created_at }; });
  app.patch('/me', pre, async (req) => { const b = z.object({ lang: z.enum(['fr', 'en']) }).parse(req.body); await db.query('UPDATE accounts SET lang = $1 WHERE id = $2', [b.lang, req.user!.accountId]); return { ok: true }; });

  /** GET/PUT /v1/me/consents — chaque consentement avec sa version et sa date (SEC-030..033). */
  const view = async (accountId: string) => {
    const cur = await currentConsents(db, accountId);
    return { noticeVersion: ctx.config.noticeVersion, consents: CONSENT_TYPES.map((t) => { const c = cur.get(t); return { type: t, choice: !!c && c.choice && !c.withdrawn_at, noticeVersion: c?.notice_version ?? null, at: c?.granted_at ?? null, needsRenewal: !!c && c.choice && c.notice_version !== ctx.config.noticeVersion }; }) };
  };
  app.get('/me/consents', pre, async (req) => view(req.user!.accountId));
  app.put('/me/consents', pre, async (req) => {
    const b = z.object({ consents: z.array(z.object({ type: z.enum(CONSENT_TYPES), choice: z.boolean() })).min(1).max(8) }).parse(req.body);
    const id = req.user!.accountId; const cur = await currentConsents(db, id);
    for (const c of b.consents) {
      if (c.type === 'CS-01' && !c.choice) throw new HttpError(400, "Les conditions d'utilisation sont nécessaires pour utiliser le compte. Pour les retirer, supprimez le compte.", 'required');
      const was = cur.get(c.type); if (was && was.choice === c.choice && was.notice_version === ctx.config.noticeVersion) continue;
      await db.query('INSERT INTO consents (id, account_id, type, notice_version, choice, withdrawn_at) VALUES ($1,$2,$3,$4,$5,$6)', [newId(), id, c.type, ctx.config.noticeVersion, c.choice, c.choice ? null : new Date()]);
      // le retrait prend effet immédiatement et efface les données concernées (SEC-033)
      if (!c.choice && c.type === 'CS-03') await eraseCategory(ctx, req.user!.pseudoId, 'all-synced');
      if (!c.choice && c.type === 'CS-04') await eraseCategory(ctx, req.user!.pseudoId, 'notes');
    }
    return view(id);
  });

  /** GET/DELETE /v1/me/devices — appareils connectés et révocation. */
  app.get('/me/devices', pre, async (req) => (await db.query<{ id: string; label: string; platform: string; last_active: string; sid: string | null }>("SELECT d.id, d.label, d.platform, d.last_active::text, (SELECT s.id FROM sessions s WHERE s.device_id = d.id AND s.revoked_at IS NULL ORDER BY s.created_at DESC LIMIT 1) AS sid FROM devices d WHERE d.account_id = $1 AND EXISTS (SELECT 1 FROM sessions s WHERE s.device_id = d.id AND s.revoked_at IS NULL) ORDER BY d.last_active DESC", [req.user!.accountId])).map((d) => ({ id: d.id, name: d.label, platform: d.platform, lastActive: d.last_active, current: d.id === req.user!.deviceId })));
  app.delete('/me/devices/:id', pre, async (req) => { const { id } = z.object({ id: z.string() }).parse(req.params); await db.query('UPDATE sessions SET revoked_at = now() WHERE device_id = $1 AND account_id = $2', [id, req.user!.accountId]); return { ok: true }; });

  /** POST /v1/me/export/code — envoie un code de confirmation ; POST /v1/me/export — tâche asynchrone ; GET /v1/me/export/:id — état + lien signé (SEC-043, MED-004). */
  app.post('/me/export/code', { ...pre, ...rl(ctx, 3, '1 hour') }, async (req) => {
    const a = await acct(req.user!.accountId); const login = openLogin(ctx, a.login_enc); const code = otp();
    await db.query("INSERT INTO otp_codes (id, login_hash, purpose, code_hash, expires_at) VALUES ($1,$2,'export',$3, now() + ($4 || ' minutes')::interval)", [newId(), sha256('acct:' + a.id), sha256(code + sha256('acct:' + a.id)), String(ctx.config.otpTtlMin)]);
    await ctx.mailer.sendCode(login, identifierKind(login)!, code, 'export');
    return { ok: true, ...(ctx.config.exposeCodes ? { devCode: code } : {}) };
  });
  app.post('/me/export', pre, async (req, reply) => {
    const b = z.object({ code: z.string().length(6) }).parse(req.body); const key = sha256('acct:' + req.user!.accountId);
    const r = (await db.query<{ id: string; code_hash: string; attempts: number }>("SELECT id, code_hash, attempts FROM otp_codes WHERE login_hash = $1 AND purpose = 'export' AND used_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 1", [key]))[0];
    if (!r || r.attempts >= 5 || r.code_hash !== sha256(b.code + key)) { if (r) await db.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [r.id]); throw new HttpError(400, 'Code invalide ou expiré.', 'bad_code'); }
    await db.query('UPDATE otp_codes SET used_at = now() WHERE id = $1', [r.id]);
    const id = newId();
    await db.query("INSERT INTO tasks (id, account_id, type) VALUES ($1,$2,'export')", [id, req.user!.accountId]);
    await db.query("INSERT INTO rights_requests (id, account_id, type, due_at) VALUES ($1,$2,'export', now() + interval '24 hours')", [newId(), req.user!.accountId]);
    setImmediate(() => { runExport(ctx, id).catch(() => undefined); });
    return reply.code(202).send({ id, state: 'pending' });
  });
  app.get('/me/export/:id', pre, async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const t = (await db.query<{ state: string; result_id: string | null }>("SELECT state, result_id FROM tasks WHERE id = $1 AND account_id = $2 AND type = 'export'", [id, req.user!.accountId]))[0];
    if (!t) throw new HttpError(404, 'Demande introuvable.', 'not_found');
    const { open } = await import('../lib/security.js'); const { getUserKey } = await import('../lib/core.js');
    const dek = t.state === 'done' ? await getUserKey(ctx, req.user!.accountId) : null;
    return { id, state: t.state, ...(dek && t.result_id ? { downloadPath: `/v1/exports/${open(t.result_id, dek, 'tok').toString('utf8')}`, expiresInDays: ctx.config.exportLinkDays } : {}) };
  });
  app.delete('/me/export/:id', pre, async (req) => { const { id } = z.object({ id: z.string() }).parse(req.params); await db.query("UPDATE export_files SET used_at = now() WHERE account_id = $1", [req.user!.accountId]); void id; return { ok: true }; });
  /** Lien signé à durée limitée, à usage unique : le jeton est le secret (fourni dans le chemin renvoyé à la personne authentifiée). */
  app.get('/exports/:token', async (req, reply) => {
    const { token } = z.object({ token: z.string().min(10) }).parse(req.params);
    const f = (await db.query<{ id: string; account_id: string; data_enc: string }>('SELECT id, account_id, data_enc FROM export_files WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()', [sha256(token)]))[0];
    if (!f) throw new HttpError(404, 'Lien expiré ou déjà utilisé.', 'not_found');
    await db.query('UPDATE export_files SET used_at = now() WHERE id = $1', [f.id]);
    const { open } = await import('../lib/security.js'); const { getUserKey } = await import('../lib/core.js');
    const dek = await getUserKey(ctx, f.account_id); if (!dek) throw new HttpError(404, 'Lien expiré ou déjà utilisé.', 'not_found');
    return reply.header('content-type', 'application/json').header('content-disposition', 'attachment; filename="kiva-export.json"').send(open(f.data_enc, dek, f.account_id).toString('utf8'));
  });

  /** DELETE /v1/me — suppression immédiate ou avec délai de rétractation (SEC-042). DELETE /v1/me/data/:category — suppression d'une catégorie. */
  app.delete('/me', pre, async (req) => {
    const b = z.object({ password: z.string().max(200).optional(), mode: z.enum(['now', 'grace']).default('grace') }).parse(req.body ?? {});
    const a = (await db.query<{ pwd_hash: string; kind: string }>('SELECT pwd_hash, kind FROM accounts WHERE id = $1', [req.user!.accountId]))[0];
    if (a.kind === 'email' && !(b.password && (await verifyPassword(b.password, a.pwd_hash)))) throw new HttpError(403, 'Mot de passe incorrect.', 'bad_credentials');
    await db.query("INSERT INTO rights_requests (id, account_id, type, due_at) VALUES ($1,$2,'suppression', now() + interval '30 days')", [newId(), req.user!.accountId]);
    return requestDeletion(ctx, req.user!.accountId, req.user!.pseudoId, b.mode);
  });
  app.post('/me/deletion/cancel', preAny, async (req) => cancelDeletion(ctx, req.user!.accountId));
  app.delete('/me/data/:category', pre, async (req) => {
    const { category } = z.object({ category: z.enum(['cycle', 'grossesse', 'notes', 'all-synced']) }).parse(req.params);
    await eraseCategory(ctx, req.user!.pseudoId, category); await audit(db, null, `data_erased:${category}`, null); return { ok: true };
  });
}
