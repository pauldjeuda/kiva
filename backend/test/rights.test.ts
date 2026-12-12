import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Env, enableSync, register, setup } from './helpers.js';
import { runRetention } from '../src/lib/jobs.js';

let env: Env; beforeAll(async () => { env = await setup(); }); afterAll(() => env.close());
const wait = async (fn: () => Promise<boolean>) => { for (let i = 0; i < 50; i++) { if (await fn()) return; await new Promise((r) => setTimeout(r, 40)); } };

describe('export, suppression, conservation', () => {
  it('export : code de confirmation, tâche asynchrone, lien signé à usage unique', async () => {
    const a = await register(env, 'x1@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    await env.call('POST', '/v1/sync/push', { ops: [{ opId: 'op-exp-00001', type: 'rdv', id: 'r1', op: 'upsert', baseVersion: 0, data: { title: 'CPN' } }] }, t);
    expect((await env.call('POST', '/v1/me/export', { code: '123456' }, t)).status).toBe(400); // sans code de confirmation valide
    const cc = await env.call('POST', '/v1/me/export/code', {}, t);
    const job = await env.call('POST', '/v1/me/export', { code: cc.body.devCode }, t); expect(job.status).toBe(202);
    let st: { state: string; downloadPath?: string } = { state: 'pending' };
    await wait(async () => { st = (await env.call('GET', `/v1/me/export/${job.body.id}`, undefined, t)).body; return st.state === 'done'; });
    expect(st.state).toBe('done');
    const file = await env.call('GET', st.downloadPath!); expect(file.status).toBe(200);
    expect(file.body.data[0]).toMatchObject({ type: 'rdv', content: { title: 'CPN' } }); expect(file.body.consents.length).toBeGreaterThan(0);
    expect((await env.call('GET', st.downloadPath!)).status).toBe(404); // à usage unique
    expect((await env.db.query('SELECT 1 FROM rights_requests WHERE type = $1', ['export'])).length).toBe(1);
  });
  it('suppression avec délai de rétractation : accès coupé, annulation possible, purge à l\'échéance', async () => {
    const a = await register(env, 'del1@example.org'); const t = a.body.accessToken;
    expect((await env.call('DELETE', '/v1/me', { password: 'faux faux faux', mode: 'grace' }, t)).status).toBe(403);
    expect((await env.call('DELETE', '/v1/me', { password: 'une phrase solide 42', mode: 'grace' }, t)).body.state).toBe('deletion_requested');
    expect((await env.call('GET', '/v1/me', undefined, t)).status).toBe(401); // accès coupé
    const l = await env.call('POST', '/v1/auth/login', { identifier: 'del1@example.org', password: 'une phrase solide 42' });
    expect(l.body.account.status).toBe('deletion_requested');
    expect((await env.call('POST', '/v1/me/deletion/cancel', {}, l.body.accessToken)).status).toBe(200);
    expect((await env.call('GET', '/v1/me', undefined, l.body.accessToken)).body.status).toBe('active');
    await env.call('DELETE', '/v1/me', { password: 'une phrase solide 42', mode: 'grace' }, l.body.accessToken);
    await env.db.query("UPDATE accounts SET deletion_at = now() - interval '1 minute' WHERE login_hash IS NOT NULL AND status = 'deletion_requested'");
    expect((await runRetention(env.ctx)).purged).toBe(1);
    expect((await env.call('POST', '/v1/auth/login', { identifier: 'del1@example.org', password: 'une phrase solide 42' })).status).toBe(401);
  });
  it('suppression immédiate : clé détruite, données illisibles, plus aucune ligne (SEC-041)', async () => {
    const a = await register(env, 'del2@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    await env.call('POST', '/v1/sync/push', { ops: [{ opId: 'op-gone-0001', type: 'rdv', id: 'r1', op: 'upsert', baseVersion: 0, data: { title: 'à effacer' } }] }, t);
    const before = (await env.db.query('SELECT 1 FROM user_keys')).length; const rowsBefore = (await env.db.query('SELECT 1 FROM sync_entities')).length;
    expect((await env.call('DELETE', '/v1/me', { password: 'une phrase solide 42', mode: 'now' }, t)).body.state).toBe('deleted');
    expect((await env.db.query('SELECT 1 FROM user_keys')).length).toBe(before - 1);
    expect(await env.db.query("SELECT 1 FROM accounts WHERE status <> 'active' OR login_hash = ''")).toHaveLength(0);
    expect((await env.db.query('SELECT 1 FROM sync_entities')).length).toBe(rowsBefore - 1);
    expect((await env.db.query<{ action: string; target: string | null }>("SELECT action, target FROM audit_log WHERE action = 'account_purged'"))[0].target).toBeNull(); // pas d'identifiant dans l'audit
  });
  it('suppression par catégorie', async () => {
    const a = await register(env, 'cat@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    await env.call('POST', '/v1/sync/push', { ops: [{ opId: 'op-cat-00001', type: 'period_day', id: '2025-01-01', op: 'upsert', baseVersion: 0, data: {} }, { opId: 'op-cat-00002', type: 'rdv', id: 'r1', op: 'upsert', baseVersion: 0, data: {} }] }, t);
    await env.call('DELETE', '/v1/me/data/cycle', undefined, t);
    const left = (await env.call('GET', '/v1/sync/pull?all=1', undefined, t)).body.changes.map((c: { type: string }) => c.type); expect(left).toEqual(['rdv']);
  });
  it('conservation : jetons, codes et exports expirés nettoyés ; comptes inactifs prévenus puis supprimés', async () => {
    const a = await register(env, 'old@example.org'); void a;
    await env.db.query("UPDATE accounts SET last_active = CURRENT_DATE - 800 WHERE login_hash = (SELECT login_hash FROM accounts ORDER BY created_at DESC LIMIT 1)");
    await runRetention(env.ctx); expect(env.mailer.notices.at(-1)!.text).toMatch(/inactif/);
    await env.db.query("UPDATE accounts SET inactivity_notice_at = now() - interval '2 months' WHERE inactivity_notice_at IS NOT NULL");
    expect((await runRetention(env.ctx)).purged).toBe(1);
  });
});
