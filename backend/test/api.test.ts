import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { openDb, Db } from '../src/db.js';
import { ConsoleMailer } from '../src/lib/mailer.js';
import { hashPassword } from '../src/lib/security.js';

let app: FastifyInstance; let db: Db; const mailer = new ConsoleMailer();
const call = async (method: string, url: string, body?: unknown, token?: string) => {
  const r = await app.inject({ method: method as 'GET', url: '/v1' + url, payload: body as object, headers: token ? { authorization: `Bearer ${token}` } : {} });
  return { status: r.statusCode, body: r.body ? JSON.parse(r.body) : null };
};
async function signup(id: string, pw = 'motdepasse1') {
  const rc = await call('POST', '/auth/request-code', { identifier: id, purpose: 'signup' });
  const s = await call('POST', '/auth/signup', { identifier: id, code: rc.body.devCode, password: pw, device: 'Test' });
  return s;
}

beforeAll(async () => { process.env.NODE_ENV = 'test'; const config = { ...loadConfig({ NODE_ENV: 'test' } as never), env: 'test', exposeCodes: true }; db = await openDb({ url: null, dir: null }); app = await buildApp({ config, db, mailer }); });
afterAll(async () => { await app.close(); await db.close(); });

describe('auth', () => {
  it('inscription, connexion, rafraîchissement avec rotation, déconnexion', async () => {
    const s = await signup('amina@example.org');
    expect(s.status).toBe(201);
    expect((await call('GET', '/me', undefined, s.body.accessToken)).body.identifier).toBe('amina@example.org');
    const l = await call('POST', '/auth/login', { identifier: 'Amina@Example.org', password: 'motdepasse1' });
    expect(l.status).toBe(200);
    const r1 = await call('POST', '/auth/refresh', { refreshToken: l.body.refreshToken });
    expect(r1.status).toBe(200);
    expect((await call('POST', '/auth/refresh', { refreshToken: l.body.refreshToken })).status).toBe(401); // ancien jeton refusé
    expect((await call('POST', '/auth/logout', {}, r1.body.accessToken)).status).toBe(200);
    expect((await call('GET', '/me', undefined, r1.body.accessToken)).status).toBe(401);
  });
  it('mauvais code, mauvais mot de passe, mineure refusée', async () => {
    await call('POST', '/auth/request-code', { identifier: 'x1@example.org', purpose: 'signup' });
    expect((await call('POST', '/auth/signup', { identifier: 'x1@example.org', code: '000000', password: 'motdepasse1' })).body.error).toBe('bad_code');
    expect((await call('POST', '/auth/login', { identifier: 'amina@example.org', password: 'faux-faux-faux' })).status).toBe(401);
    expect((await call('POST', '/auth/login', { identifier: 'inconnu@example.org', password: 'faux-faux-faux' })).status).toBe(401);
    const rc = await call('POST', '/auth/request-code', { identifier: 'ado@example.org', purpose: 'signup' });
    expect((await call('POST', '/auth/signup', { identifier: 'ado@example.org', code: rc.body.devCode, password: 'motdepasse1', ageBand: 'minor' })).status).toBe(403);
  });
  it('récupération : nouveau mot de passe et révocation des sessions', async () => {
    const s = await signup('rec@example.org');
    const rc = await call('POST', '/auth/request-code', { identifier: 'rec@example.org', purpose: 'recover' });
    expect((await call('POST', '/auth/recover', { identifier: 'rec@example.org', code: rc.body.devCode, newPassword: 'nouveaumdp9' })).status).toBe(200);
    expect((await call('GET', '/me', undefined, s.body.accessToken)).status).toBe(401);
    expect((await call('POST', '/auth/login', { identifier: 'rec@example.org', password: 'nouveaumdp9' })).status).toBe(200);
  });
  it("n'envoie pas de code de récupération à un compte inexistant, sans le révéler", async () => {
    const before = mailer.sent.length;
    const r = await call('POST', '/auth/request-code', { identifier: 'ghost@example.org', purpose: 'recover' });
    expect(r.status).toBe(200); expect(mailer.sent.length).toBe(before);
  });
  it('valide les entrées', async () => { expect((await call('POST', '/auth/login', { identifier: 'pas un identifiant', password: 'x' })).status).toBe(400); });
});

describe('compte, consentements, appareils, export, suppression', () => {
  it('consentements, appareils, export, suppression', async () => {
    const s = await signup('c@example.org'); const t = s.body.accessToken;
    expect((await call('PATCH', '/me', { consents: { sync: true } }, t)).body.consents.sync).toBe(true);
    const l2 = await call('POST', '/auth/login', { identifier: 'c@example.org', password: 'motdepasse1', device: 'Tablette' });
    const devs = await call('GET', '/me/devices', undefined, t);
    expect(devs.body).toHaveLength(2);
    const other = devs.body.find((d: { current: boolean }) => !d.current);
    await call('DELETE', `/me/devices/${other.id}`, undefined, t);
    expect((await call('GET', '/me', undefined, l2.body.accessToken)).status).toBe(401);
    expect((await call('GET', '/me/export', undefined, t)).body.account.identifier).toBe('c@example.org');
    expect((await call('DELETE', '/me', { password: 'faux' }, t)).status).toBe(403);
    expect((await call('DELETE', '/me', { password: 'motdepasse1' }, t)).status).toBe(200);
    expect((await call('POST', '/auth/login', { identifier: 'c@example.org', password: 'motdepasse1' })).status).toBe(401);
  });
});

describe('sauvegarde chiffrée', () => {
  it('exige le consentement, détecte les conflits, chiffre au repos', async () => {
    const s = await signup('sync@example.org'); const t = s.body.accessToken;
    expect((await call('GET', '/sync', undefined, t)).body.error).toBe('sync_disabled');
    await call('PATCH', '/me', { consents: { sync: true } }, t);
    const blob = JSON.stringify({ periodDays: ['2025-01-02'], secret: 'ceci-est-prive' });
    expect((await call('PUT', '/sync', { baseVersion: 0, blob }, t)).body.version).toBe(1);
    const raw = (await db.query<{ ciphertext: string }>('SELECT ciphertext FROM sync_blobs'))[0].ciphertext;
    expect(raw).not.toContain('ceci-est-prive');
    expect((await call('GET', '/sync', undefined, t)).body.blob).toBe(blob);
    expect((await call('PUT', '/sync', { baseVersion: 1, blob: '{"a":2}' }, t)).body.version).toBe(2);
    const conflict = await call('PUT', '/sync', { baseVersion: 1, blob: '{"a":3}' }, t);
    expect(conflict.status).toBe(409); expect(conflict.body.serverVersion).toBe(2);
    expect((await call('PUT', '/sync', { baseVersion: 1, blob: '{"a":3}', force: true }, t)).body.version).toBe(3);
    await call('PATCH', '/me', { consents: { sync: false } }, t);
    expect((await db.query('SELECT 1 FROM sync_blobs'))).toHaveLength(0);
  });
});

describe('contenus et back-office', () => {
  it('publication soumise à relecture, signalements, rôles', async () => {
    const user = await signup('u@example.org');
    await db.query("INSERT INTO users (id, identifier, kind, password_hash, role) VALUES ('ed1','ed@example.org','email',$1,'editor')", [await hashPassword('editeur-mdp-1')]);
    const ed = (await call('POST', '/auth/login', { identifier: 'ed@example.org', password: 'editeur-mdp-1' })).body.accessToken;
    expect((await call('GET', '/admin/articles', undefined, user.body.accessToken)).status).toBe(403);
    const art = { id: 'test-article', title: 'Un article', cat: 'cycle', category: 'Cycle', body: { summary: 'Résumé' } };
    expect((await call('POST', '/admin/articles', art, ed)).status).toBe(201);
    expect((await call('GET', '/content/articles')).body).toHaveLength(0);
    expect((await call('POST', '/admin/articles/test-article/transition', { status: 'published' }, ed)).status).toBe(422);
    expect((await call('POST', '/admin/articles/test-article/transition', { status: 'published', reviewer: 'Dr Test' }, ed)).status).toBe(200);
    const list = await call('GET', '/content/articles');
    expect(list.body).toHaveLength(1); expect(list.body[0].reviewed).toBe(true);
    const v1 = (await call('GET', '/content/manifest')).body.version;
    await call('PUT', '/admin/articles/test-article', { ...art, title: 'Modifié', id: undefined }, ed);
    expect((await call('GET', '/content/articles')).body).toHaveLength(0);
    expect((await call('GET', '/content/manifest')).body.version).not.toBe(v1);
    const rep = await call('POST', '/reports', { ref: 'article-test', reason: 'Information incorrecte' }, user.body.accessToken);
    expect(rep.status).toBe(201);
    expect((await call('GET', '/admin/reports', undefined, ed)).body).toHaveLength(1);
    expect((await call('POST', `/admin/reports/${rep.body.id}/resolve`, { status: 'resolved', resolution: 'Corrigé' }, ed)).status).toBe(200);
    expect((await call('GET', '/admin/stats', undefined, ed)).status).toBe(403);
  });
  it('ressources vérifiées et signes d\'alerte', async () => {
    const ed = (await call('POST', '/auth/login', { identifier: 'ed@example.org', password: 'editeur-mdp-1' })).body.accessToken;
    await call('POST', '/admin/resources', { id: 'samu', kind: 'urgence', name: 'SAMU', phone: '119', zone: 'National', hours: '24h/24' }, ed);
    expect((await call('GET', '/content/resources')).body[0].verified).toBeNull();
    await call('POST', '/admin/resources/samu/verify', {}, ed);
    expect((await call('GET', '/content/resources')).body[0].verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await call('POST', '/admin/alerts', { id: 'sig-1', ctx: 'grossesse', level: 'urgence', text: 'Saignement abondant', action: 'Appelez les secours' }, ed);
    expect((await call('GET', '/content/alerts')).body[0].level).toBe('urgence');
  });
  it('mesures anonymes en liste blanche et retours', async () => {
    expect((await call('POST', '/analytics', { events: [{ name: 'app_open' }] })).status).toBe(202);
    expect((await call('POST', '/analytics', { events: [{ name: 'cycle_length_27' }] })).status).toBe(400);
    expect((await call('POST', '/feedback', { ref: 'article-1', helpful: true })).status).toBe(201);
  });
});
