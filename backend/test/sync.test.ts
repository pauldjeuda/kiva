import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Env, enableSync, register, setup } from './helpers.js';

let env: Env; beforeAll(async () => { env = await setup(); }); afterAll(() => env.close());
const op = (opId: string, type: string, id: string, data: unknown, baseVersion = 0, kind = 'upsert') => ({ opId, type, id, op: kind, baseVersion, data });
const push = (token: string, ...ops: unknown[]) => env.call('POST', '/v1/sync/push', { ops }, token);

describe('synchronisation par journal d\'opérations', () => {
  it('exige le consentement CS-03 ; les notes exigent en plus CS-04', async () => {
    const a = await register(env, 's1@example.org'); const t = a.body.accessToken;
    expect((await push(t, op('op-00000001', 'daily', '2025-01-02', { mood: 'calme' }))).body.error).toBe('sync_disabled');
    await enableSync(env, t);
    expect((await push(t, op('op-00000002', 'daily', '2025-01-02', { mood: 'calme' }))).body.results[0].status).toBe('applied');
    expect((await push(t, op('op-00000003', 'note', 'n1', { text: 'privé' }))).body.results[0]).toMatchObject({ status: 'rejected', reason: 'consent_required' });
    await enableSync(env, t, true);
    expect((await push(t, op('op-00000003', 'note', 'n1', { text: 'privé' }))).body.results[0].status).toBe('applied');
  });
  it('idempotence : renvoyer une opération ne duplique rien (SYN-002)', async () => {
    const a = await register(env, 's2@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    const o = op('op-idem-0001', 'rdv', 'r1', { title: 'CPN' });
    const r1 = await push(t, o); const r2 = await push(t, o);
    expect(r2.body.results[0]).toMatchObject({ status: 'applied', duplicate: true, version: r1.body.results[0].version });
    const pull = await env.call('GET', '/v1/sync/pull?all=1', undefined, t);
    expect(pull.body.changes.filter((c: { id: string }) => c.id === 'r1')).toHaveLength(1);
  });
  it('ordre par séquence serveur, curseur paginé, appareil exclu de ses propres changements (SYN-003)', async () => {
    const a = await register(env, 's3@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    const b = await env.call('POST', '/v1/auth/login', { identifier: 's3@example.org', password: 'une phrase solide 42', device: { label: 'Tel B', platform: 'ios' } }); const tb = b.body.accessToken;
    await push(t, ...[1, 2, 3, 4, 5].map((i) => op(`op-page-000${i}`, 'rdv', `r${i}`, { n: i })));
    expect((await env.call('GET', '/v1/sync/pull', undefined, t)).body.changes).toHaveLength(0); // ses propres changements
    const p1 = await env.call('GET', '/v1/sync/pull?limit=2', undefined, tb); expect(p1.body.changes).toHaveLength(2); expect(p1.body.hasMore).toBe(true);
    const p2 = await env.call('GET', `/v1/sync/pull?limit=10&cursor=${p1.body.cursor}`, undefined, tb); expect(p2.body.changes).toHaveLength(3); expect(p2.body.hasMore).toBe(false);
    const seqs = [...p1.body.changes, ...p2.body.changes].map((c: { seq: number }) => c.seq); expect([...seqs].sort((x, y) => x - y)).toEqual(seqs);
    expect((await env.call('GET', `/v1/sync/pull?cursor=${p2.body.cursor}`, undefined, tb)).body.changes).toHaveLength(0);
  });
  it('entités structurantes : aucun écrasement silencieux, le serveur renvoie sa version (E-19)', async () => {
    const a = await register(env, 's4@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    await push(t, op('op-preg-0001', 'pregnancy', 'main', { date: '2025-01-01' }));
    const c = (await push(t, op('op-preg-0002', 'pregnancy', 'main', { date: '2025-02-01' }, 0))).body.results[0];
    expect(c.status).toBe('conflict'); expect(c.server.date).toBe('2025-01-01');
    expect((await push(t, op('op-preg-0003', 'pregnancy', 'main', { date: '2025-02-01' }, c.version))).body.results[0].status).toBe('applied');
  });
  it('notes libres : les deux versions sont conservées (copie de conflit)', async () => {
    const a = await register(env, 's5@example.org'); const t = a.body.accessToken; await enableSync(env, t, true);
    await push(t, op('op-note-0001', 'note', 'n1', { text: 'version A' }));
    const c = (await push(t, op('op-note-0002', 'note', 'n1', { text: 'version B' }, 0))).body.results[0];
    expect(c.status).toBe('conflict_copy'); expect(c.copyId).toMatch(/^n1~/);
    const b = await env.call('POST', '/v1/auth/login', { identifier: 's5@example.org', password: 'une phrase solide 42', device: { label: 'B', platform: 'ios' } });
    const texts = (await env.call('GET', '/v1/sync/pull?all=1', undefined, b.body.accessToken)).body.changes.map((x: { data: { text: string } }) => x.data.text).sort();
    expect(texts).toEqual(['version A', 'version B']);
  });
  it('entrées quotidiennes : fusion champ par champ avec valeur précédente conservée', async () => {
    const a = await register(env, 's6@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    await push(t, op('op-day-00001', 'daily', '2025-03-01', { mood: 'calme', pain: 'aucune' }));
    const r = (await push(t, op('op-day-00002', 'daily', '2025-03-01', { mood: 'triste', energy: 'basse' }, 0))).body.results[0];
    expect(r.status).toBe('merged');
    const day = (await env.call('GET', '/v1/sync/pull?all=1', undefined, t)).body.changes.find((c: { id: string }) => c.id === '2025-03-01');
    expect(day.data).toMatchObject({ mood: 'triste', pain: 'aucune', energy: 'basse' }); expect(day.data._prev[0].mood).toBe('calme');
  });
  it('une suppression l\'emporte sur une modification concurrente (SYN-005)', async () => {
    const a = await register(env, 's7@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    await push(t, op('op-del-00001', 'rdv', 'r1', { title: 'x' }));
    await push(t, op('op-del-00002', 'rdv', 'r1', undefined, 1, 'delete'));
    expect((await push(t, op('op-del-00003', 'rdv', 'r1', { title: 'modifié' }, 1))).body.results[0]).toMatchObject({ status: 'ignored', reason: 'deleted_wins' });
    const ch = (await env.call('GET', '/v1/sync/pull?all=1', undefined, t)).body.changes.find((c: { id: string }) => c.id === 'r1'); expect(ch.deleted).toBe(true); expect(ch.data).toBeNull();
  });
  it('un élément supprimé peut être recréé par un appareil qui connaît la suppression', async () => {
    const a = await register(env, 's7b@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    await push(t, op('op-rec-00001', 'rdv', 'r9', { title: 'x' })); await push(t, op('op-rec-00002', 'rdv', 'r9', undefined, 1, 'delete'));
    const r = (await push(t, op('op-rec-00003', 'rdv', 'r9', { title: 'de retour' }, 2))).body.results[0]; expect(r).toMatchObject({ status: 'applied', version: 3 });
    expect((await env.call('GET', '/v1/sync/pull?all=1', undefined, t)).body.changes.find((c: { id: string }) => c.id === 'r9')).toMatchObject({ deleted: false, data: { title: 'de retour' } });
  });
  it('isolation entre utilisatrices (RLS) et chiffrement par utilisatrice (API-002, SEC-024, BDD-002)', async () => {
    const a = await register(env, 'iso-a@example.org'); const b = await register(env, 'iso-b@example.org');
    await enableSync(env, a.body.accessToken); await enableSync(env, b.body.accessToken);
    await push(a.body.accessToken, op('op-iso-00001', 'rdv', 'secret', { title: 'données-de-A' }));
    expect((await env.call('GET', '/v1/sync/pull?all=1', undefined, b.body.accessToken)).body.changes).toHaveLength(0);
    const rows = await env.db.query<{ data_enc: string }>('SELECT data_enc FROM sync_entities'); expect(rows[0].data_enc).not.toContain('données-de-A');
    // au niveau de la base : une session restreinte au pseudonyme de B ne voit rien de A, même avec une requête sans filtre
    const pb = (await env.db.query<{ pseudo_id: string }>("SELECT pseudo_id FROM accounts WHERE login_hash = (SELECT login_hash FROM accounts ORDER BY created_at DESC LIMIT 1)"))[0].pseudo_id;
    expect(await env.db.asUser(pb, (q) => q('SELECT * FROM sync_entities'))).toHaveLength(0);
    await expect(env.db.asUser(pb, (q) => q("INSERT INTO sync_entities (pseudo_id, etype, eid, version, seq) VALUES ('autre','x','y',1,1)"))).rejects.toThrow();
    await expect(env.db.asUser(pb, (q) => q('SELECT * FROM accounts'))).rejects.toThrow(); // l'identité n'est pas accessible depuis l'ensemble santé
    // la table santé ne contient jamais l'identifiant de compte (BDD-001)
    const acc = (await env.db.query<{ id: string }>('SELECT id FROM accounts')).map((r) => r.id);
    const ids = (await env.db.query<{ pseudo_id: string }>('SELECT DISTINCT pseudo_id FROM sync_entities')).map((r) => r.pseudo_id); expect(ids.some((i) => acc.includes(i))).toBe(false);
  });
  it('retrait du consentement CS-03 : arrêt immédiat et effacement des données synchronisées (SEC-033)', async () => {
    const a = await register(env, 's8@example.org'); const t = a.body.accessToken; await enableSync(env, t);
    await push(t, op('op-wd-000001', 'rdv', 'r1', { title: 'x' }));
    await env.call('PUT', '/v1/me/consents', { consents: [{ type: 'CS-03', choice: false }] }, t);
    expect((await push(t, op('op-wd-000002', 'rdv', 'r2', {}))).body.error).toBe('sync_disabled');
    await enableSync(env, t); expect((await env.call('GET', '/v1/sync/pull?all=1', undefined, t)).body.changes).toHaveLength(0);
  });
  it('nouvelle version de notice : nouveau consentement demandé, ancien conservé (SEC-032)', async () => {
    const a = await register(env, 's9@example.org'); await enableSync(env, a.body.accessToken);
    env.ctx.config.noticeVersion = '2026-01';
    const c = (await env.call('GET', '/v1/me/consents', undefined, a.body.accessToken)).body;
    expect(c.consents.find((x: { type: string }) => x.type === 'CS-03').needsRenewal).toBe(true);
    expect((await env.call('PUT', '/v1/me/consents', { consents: [{ type: 'CS-01', choice: false }] }, a.body.accessToken)).status).toBe(400);
    await env.call('PUT', '/v1/me/consents', { consents: [{ type: 'CS-03', choice: true }] }, a.body.accessToken);
    expect((await env.db.query('SELECT 1 FROM consents WHERE type = $1', ['CS-03'])).length).toBeGreaterThanOrEqual(2);
    env.ctx.config.noticeVersion = '2025-01';
  });
});
