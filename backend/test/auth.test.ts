import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Env, register, setup } from './helpers.js';

let env: Env; beforeAll(async () => { env = await setup(); }); afterAll(() => env.close());

describe('authentification', () => {
  it("inscription : consentement CS-01 enregistré, identifiant chiffré, pseudonyme distinct de l'identifiant de compte", async () => {
    const r = await register(env, 'amina@example.org'); expect(r.status).toBe(201);
    const acc = (await env.db.query<{ id: string; pseudo_id: string; login_enc: string }>('SELECT id, pseudo_id, login_enc FROM accounts'))[0];
    expect(acc.pseudo_id).not.toBe(acc.id); expect(acc.login_enc).not.toContain('amina');
    const c = await env.call('GET', '/v1/me/consents', undefined, r.body.accessToken);
    expect(c.body.consents.find((x: { type: string }) => x.type === 'CS-01').choice).toBe(true);
    expect(c.body.consents.find((x: { type: string }) => x.type === 'CS-03').choice).toBe(false); // jamais pré-coché
    expect((await env.call('GET', '/v1/me', undefined, r.body.accessToken)).body.identifier).toBe('amina@example.org');
  });
  it('mot de passe : refus des mots de passe courants, conditions obligatoires, mineures refusées', async () => {
    const rc = await env.call('POST', '/v1/auth/otp/request', { identifier: 'w@example.org', purpose: 'register' });
    expect((await env.call('POST', '/v1/auth/register', { identifier: 'w@example.org', code: rc.body.devCode, password: 'motdepasse1', noticeAccepted: true })).body.error).toBe('weak_password');
    const rc2 = await env.call('POST', '/v1/auth/otp/request', { identifier: 'w@example.org', purpose: 'register' });
    expect((await env.call('POST', '/v1/auth/register', { identifier: 'w@example.org', code: rc2.body.devCode, password: 'une phrase solide 42' })).status).toBe(400); // noticeAccepted manquant
    expect((await register(env, 'ado@example.org', undefined, { ageBand: 'minor' })).status).toBe(403);
  });
  it("réponses uniformes : aucun indice sur l'existence d'un compte, aucun code envoyé aux inconnus", async () => {
    const before = env.mailer.sent.length;
    const a = await env.call('POST', '/v1/auth/otp/request', { identifier: 'fantome@example.org', purpose: 'recover' });
    const b = await env.call('POST', '/v1/auth/otp/request', { identifier: 'amina@example.org', purpose: 'recover' });
    expect(a.status).toBe(200); expect(Object.keys(a.body)).toEqual(Object.keys(b.body));
    expect(env.mailer.sent.length).toBe(before + 1);
    const l1 = await env.call('POST', '/v1/auth/login', { identifier: 'fantome@example.org', password: 'xxxxxxxxxx' });
    const l2 = await env.call('POST', '/v1/auth/login', { identifier: 'amina@example.org', password: 'xxxxxxxxxx' });
    expect(l1.status).toBe(401); expect(l1.body).toEqual(l2.body);
  });
  it('codes à usage unique : 5 essais maximum, usage unique, limite par identifiant', async () => {
    const rc = await env.call('POST', '/v1/auth/otp/request', { identifier: 'otp@example.org', purpose: 'register' });
    for (let i = 0; i < 5; i++) await env.call('POST', '/v1/auth/register', { identifier: 'otp@example.org', code: '000000', password: 'une phrase solide 42', noticeAccepted: true });
    expect((await env.call('POST', '/v1/auth/register', { identifier: 'otp@example.org', code: rc.body.devCode, password: 'une phrase solide 42', noticeAccepted: true })).body.error).toBe('bad_code'); // verrouillé après 5 essais
    let last = 200; for (let i = 0; i < 6; i++) last = (await env.call('POST', '/v1/auth/otp/request', { identifier: 'spam@example.org', purpose: 'register' })).status; expect(last).toBe(429);
  });
  it('jetons : rotation, et la réutilisation d\'un ancien jeton révoque toute la session (SEC-003)', async () => {
    const s = await register(env, 'rot@example.org');
    const r1 = await env.call('POST', '/v1/auth/refresh', { refreshToken: s.body.refreshToken }); expect(r1.status).toBe(200);
    const reuse = await env.call('POST', '/v1/auth/refresh', { refreshToken: s.body.refreshToken }); expect(reuse.status).toBe(401);
    expect((await env.call('POST', '/v1/auth/refresh', { refreshToken: r1.body.refreshToken })).status).toBe(401); // le nouveau jeton est révoqué aussi
    expect((await env.call('GET', '/v1/me', undefined, r1.body.accessToken)).status).toBe(401);
  });
  it('récupération : révoque toutes les sessions et envoie un message de service neutre', async () => {
    const s = await register(env, 'rec@example.org');
    const rc = await env.call('POST', '/v1/auth/otp/request', { identifier: 'rec@example.org', purpose: 'recover' });
    expect((await env.call('POST', '/v1/auth/recover', { identifier: 'rec@example.org', code: rc.body.devCode, newPassword: 'nouvelle phrase solide 7' })).status).toBe(200);
    expect((await env.call('GET', '/v1/me', undefined, s.body.accessToken)).status).toBe(401);
    expect(env.mailer.notices.at(-1)!.text).not.toMatch(/cycle|règles|grossesse|santé/i); // SEC-006
    expect((await env.call('POST', '/v1/auth/login', { identifier: 'rec@example.org', password: 'nouvelle phrase solide 7' })).status).toBe(200);
  });
  it('téléphone : connexion par code à usage unique', async () => {
    const s = await register(env, '+237650000001', undefined, { password: undefined }); expect(s.status).toBe(201);
    const rc = await env.call('POST', '/v1/auth/otp/request', { identifier: '+237 650 000 001', purpose: 'login' });
    const l = await env.call('POST', '/v1/auth/otp/verify', { identifier: '+237650000001', code: rc.body.devCode, device: { label: 'Autre', platform: 'ios' } });
    expect(l.status).toBe(200);
    expect((await env.call('GET', '/v1/me/devices', undefined, l.body.accessToken)).body).toHaveLength(2);
  });
  it('appareils : liste et révocation à distance', async () => {
    const a = await register(env, 'dev@example.org');
    const b = await env.call('POST', '/v1/auth/login', { identifier: 'dev@example.org', password: 'une phrase solide 42', device: { label: 'Tablette', platform: 'android' } });
    const list = (await env.call('GET', '/v1/me/devices', undefined, a.body.accessToken)).body; expect(list).toHaveLength(2);
    const other = list.find((d: { current: boolean }) => !d.current);
    await env.call('DELETE', `/v1/me/devices/${other.id}`, undefined, a.body.accessToken);
    expect((await env.call('GET', '/v1/me', undefined, b.body.accessToken)).status).toBe(401);
  });
});
