import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Env, register, setup, staffToken } from './helpers.js';
import { canonical, totpAt, verifyJson, publicKeyB64 } from '../src/lib/security.js';
import { PUBLIC_PATHS } from '../src/openapi.js';

let env: Env; beforeAll(async () => { env = await setup(); }); afterAll(() => env.close());
const ART = { id: 'cycle-regles', title: 'Comprendre les règles', cat: 'cycle', category: 'Cycle et règles', body: { summary: 'Résumé', consult: 'Si douleurs intenses', tips: ['Boire de l\'eau'] } };
const adm = (m: string, u: string, b?: unknown, t?: string) => env.call(m, '/admin/v1' + u, b, t);

describe('back-office : accès et rôles', () => {
  it('second facteur obligatoire : enrôlement à la première connexion, puis code requis (SEC-005)', async () => {
    const { createStaff } = await import('../src/lib/staff.js'); await createStaff(env.ctx, 'a@kiva.test', 'equipe-phrase-solide-1', ['analyst']);
    const first = await adm('POST', '/auth/login', { email: 'a@kiva.test', password: 'equipe-phrase-solide-1' }); expect(first.status).toBe(202); expect(first.body.otpauthUrl).toContain('otpauth://');
    expect((await adm('POST', '/auth/login', { email: 'a@kiva.test', password: 'equipe-phrase-solide-1' })).body.error).toBe('totp_required');
    expect((await adm('POST', '/auth/login', { email: 'a@kiva.test', password: 'equipe-phrase-solide-1', totp: '000000' })).status).toBe(401);
    expect((await adm('POST', '/auth/login', { email: 'a@kiva.test', password: 'faux', totp: totpAt(first.body.secret) })).status).toBe(401);
    const ok = await adm('POST', '/auth/login', { email: 'a@kiva.test', password: 'equipe-phrase-solide-1', totp: totpAt(first.body.secret) }); expect(ok.status).toBe(200);
    expect(ok.body.expiresIn).toBeLessThanOrEqual(1800); // sessions courtes
  });
  it("les jetons d'application ne donnent aucun accès au back-office et inversement", async () => {
    const u = await register(env, 'user@example.org'); const s = await staffToken(env, 'b@kiva.test', ['admin_tech']);
    expect((await adm('GET', '/staff', undefined, u.body.accessToken)).status).toBe(401);
    expect((await env.call('GET', '/v1/me', undefined, s.token)).status).toBe(401);
  });
  it('matrice de permissions appliquée côté serveur (ADM-002)', async () => {
    const analyst = await staffToken(env, 'an@kiva.test', ['analyst']); const support = await staffToken(env, 'su@kiva.test', ['support']); const editor = await staffToken(env, 'ed0@kiva.test', ['editor']);
    expect((await adm('POST', '/contents', ART, analyst.token)).status).toBe(403);
    expect((await adm('GET', '/stats', undefined, analyst.token)).status).toBe(200);
    expect((await adm('GET', '/audit', undefined, analyst.token)).status).toBe(403);
    expect((await adm('POST', '/contents/x/publish', {}, editor.token)).status).toBe(403);
    expect((await adm('GET', '/staff', undefined, support.token)).status).toBe(403);
  });
  it("support : état technique d'un compte uniquement, jamais de donnée de santé (ADM-006)", async () => {
    await register(env, 'cible@example.org'); const support = await staffToken(env, 'su2@kiva.test', ['support']);
    const r = await adm('GET', '/accounts/lookup?identifier=cible@example.org', undefined, support.token);
    expect(Object.keys(r.body).sort()).toEqual(['createdAt', 'devices', 'id', 'kind', 'lastActive', 'status']);
    expect((await adm('GET', '/accounts/lookup?identifier=inconnu@example.org', undefined, support.token)).status).toBe(404);
  });
  it('rôles : gestion réservée à l\'administrateur, pas de modification de ses propres rôles', async () => {
    const root = await staffToken(env, 'root@kiva.test', ['admin_tech']);
    const c = await adm('POST', '/staff', { email: 'new@kiva.test', password: 'equipe-phrase-solide-1', roles: ['editor'] }, root.token); expect(c.status).toBe(201);
    expect((await adm('PUT', `/staff/${root.id}/roles`, { roles: ['analyst'] }, root.token)).status).toBe(400);
    expect((await adm('PUT', `/staff/${c.body.id}/roles`, { roles: ['editor', 'analyst'] }, root.token)).status).toBe(200);
    await adm('DELETE', `/staff/${c.body.id}`, undefined, root.token);
    expect((await adm('POST', '/auth/login', { email: 'new@kiva.test', password: 'equipe-phrase-solide-1' })).status).toBe(401);
  });
});

describe('contenus : relecture, publication, manifeste signé, retrait express', () => {
  it('cycle complet avec quatre yeux, versions, manifeste signé et vérifiable', async () => {
    const editor = await staffToken(env, 'ed@kiva.test', ['editor']); const reviewer = await staffToken(env, 'rv@kiva.test', ['health_reviewer']); const chief = await staffToken(env, 'ch@kiva.test', ['resp_editorial']);
    expect((await adm('POST', '/contents', ART, editor.token)).status).toBe(201);
    expect((await adm('POST', '/contents/cycle-regles/submit', {}, editor.token)).status).toBe(200);
    expect((await env.call('GET', '/v1/catalog/items')).body.items).toHaveLength(0); // rien de public avant publication
    expect((await adm('POST', '/contents/cycle-regles/publish', {}, chief.token)).status).toBe(422); // pas relu
    expect((await adm('POST', '/contents/cycle-regles/review', { approve: true }, editor.token)).status).toBe(403); // pas relecteur
    expect((await adm('POST', '/contents/cycle-regles/review', { approve: true }, reviewer.token)).status).toBe(200);
    expect((await adm('POST', '/contents/cycle-regles/publish', {}, editor.token)).status).toBe(403); // l'éditeur ne publie pas
    expect((await adm('POST', '/contents/cycle-regles/publish', {}, chief.token)).status).toBe(200);
    const items = (await env.call('GET', '/v1/catalog/items')).body.items; expect(items).toHaveLength(1); expect(items[0].reviewed).toBe(true); expect(JSON.stringify(items[0])).not.toContain('@'); // pas d'identité du personnel dans l'API publique
    const m = (await env.call('GET', '/v1/catalog/manifest')).body;
    expect(m.manifest.items[0]).toMatchObject({ id: 'cycle-regles', type: 'article' }); expect(m.manifest.pinned.alerts).toBeDefined();
    expect(verifyJson(canonical(m.manifest), m.signature, env.ctx.config.signingSeed)).toBe(true); // SYN-008
    expect(verifyJson(canonical({ ...m.manifest, version: 'altéré' }), m.signature, env.ctx.config.signingSeed)).toBe(false);
    expect((await env.call('GET', '/v1/catalog/key')).body.publicKey).toBe(publicKeyB64(env.ctx.config.signingSeed));
    // validation par empreinte
    const one = await env.call('GET', '/v1/catalog/items/cycle-regles'); const tag = one.headers.etag as string;
    const cached = await env.app.inject({ method: 'GET', url: '/v1/catalog/items/cycle-regles', headers: { 'if-none-match': tag } }); expect(cached.statusCode).toBe(304);
    expect((await env.call('GET', '/v1/catalog/manifest')).headers.etag).toBeTruthy();
  });
  it("l'auteur ne peut pas relire son propre contenu (cumul interdit) ; modifier un contenu publié le dépublie", async () => {
    const both = await staffToken(env, 'both@kiva.test', ['editor', 'health_reviewer']); const chief = await staffToken(env, 'ch2@kiva.test', ['resp_editorial']);
    await adm('POST', '/contents', { ...ART, id: 'auto-relu' }, both.token); await adm('POST', '/contents/auto-relu/submit', {}, both.token);
    expect((await adm('POST', '/contents/auto-relu/review', { approve: true }, both.token)).body.error).toBe('conflict_of_roles');
    const v0 = (await env.call('GET', '/v1/catalog/manifest')).body.manifest.version;
    await adm('PUT', '/contents/cycle-regles', { ...ART, title: 'Titre modifié', id: undefined }, chief.token);
    expect((await env.call('GET', '/v1/catalog/items')).body.items).toHaveLength(0);
    expect((await env.call('GET', '/v1/catalog/manifest')).body.manifest.version).not.toBe(v0);
    const vs = await adm('GET', '/contents/cycle-regles/versions', undefined, chief.token); expect(vs.body.length).toBeGreaterThanOrEqual(2);
    await adm('POST', '/contents/cycle-regles/restore', { version: 1 }, chief.token);
    expect((await adm('GET', '/contents/cycle-regles', undefined, chief.token)).body.title).toBe('Comprendre les règles');
  });
  it('champs obligatoires à la soumission ; contenu à risque élevé sans sources refusé (CMS-002)', async () => {
    const ed = await staffToken(env, 'ed2@kiva.test', ['editor']);
    await adm('POST', '/contents', { ...ART, id: 'incomplet', body: { summary: 'x' } }, ed.token);
    expect((await adm('POST', '/contents/incomplet/submit', {}, ed.token)).body.error).toBe('incomplete');
    await adm('POST', '/contents', { ...ART, id: 'risque', risk: 'eleve' }, ed.token);
    expect((await adm('POST', '/contents/risque/submit', {}, ed.token)).body.message).toContain('sources');
  });
  it('retrait express : dépublication et nouveau manifeste en un geste ; demande du relecteur ; programmation', async () => {
    const ed = await staffToken(env, 'ed3@kiva.test', ['editor']); const rv = await staffToken(env, 'rv3@kiva.test', ['health_reviewer']); const ch = await staffToken(env, 'ch3@kiva.test', ['resp_editorial']); const tech = await staffToken(env, 'te@kiva.test', ['admin_tech']);
    await adm('POST', '/contents', { ...ART, id: 'a-retirer' }, ed.token); await adm('POST', '/contents/a-retirer/submit', {}, ed.token); await adm('POST', '/contents/a-retirer/review', { approve: true }, rv.token);
    await adm('POST', '/contents/a-retirer/publish', {}, ch.token);
    const v1 = (await env.call('GET', '/v1/catalog/manifest')).body.manifest.version;
    expect((await adm('POST', '/contents/a-retirer/retract', {}, ed.token)).status).toBe(403);
    expect((await adm('POST', '/contents/a-retirer/retract-request', {}, rv.token)).status).toBe(200);
    expect((await adm('GET', '/reports', undefined, ch.token)).body[0].critical).toBe(true);
    expect((await adm('POST', '/contents/a-retirer/retract', {}, tech.token)).status).toBe(200);
    expect((await env.call('GET', '/v1/catalog/items/a-retirer')).status).toBe(404); expect((await env.call('GET', '/v1/catalog/manifest')).body.manifest.version).not.toBe(v1);
    // programmation
    await adm('POST', '/contents', { ...ART, id: 'plus-tard' }, ed.token); await adm('POST', '/contents/plus-tard/submit', {}, ed.token); await adm('POST', '/contents/plus-tard/review', { approve: true }, rv.token);
    const sched = await adm('POST', '/contents/plus-tard/publish', { at: new Date(Date.now() + 3600e3).toISOString() }, ch.token); expect(sched.body.scheduled).toBe(true);
    expect((await env.call('GET', '/v1/catalog/items/plus-tard')).status).toBe(404);
    await env.db.query("UPDATE contents SET publish_at = now() - interval '1 minute' WHERE id = 'plus-tard'");
    const { publishDue } = await import('../src/lib/catalog.js'); expect(await publishDue(env.ctx)).toBe(1);
    expect((await env.call('GET', '/v1/catalog/items/plus-tard')).status).toBe(200);
  });
  it('recherche : accents, fautes de frappe, synonymes ; aucune requête conservée (SRC-002, SRC-003)', async () => {
    const accents = await env.call('GET', '/v1/catalog/search?q=r%C3%A8gles'); const sans = await env.call('GET', '/v1/catalog/search?q=regles');
    expect(accents.body.results.length).toBeGreaterThan(0); expect(sans.body.results[0].id).toBe(accents.body.results[0].id);
    expect((await env.call('GET', '/v1/catalog/search?q=reglas')).body.results.length).toBeGreaterThan(0); // faute de frappe
    expect((await env.call('GET', '/v1/catalog/search?q=menstruation')).body.results.length).toBeGreaterThan(0); // synonyme validé
    expect((await env.db.query("SELECT 1 FROM analytics_events WHERE props::text LIKE '%regle%'")).length).toBe(0);
  });
});

describe('signes d\'alerte, ressources, paramètres, configuration', () => {
  it('signes d\'alerte : deux relecteurs distincts de l\'auteur avant publication (CTN-010)', async () => {
    const ch = await staffToken(env, 'ch4@kiva.test', ['resp_editorial']); const r1 = await staffToken(env, 'r1@kiva.test', ['health_reviewer']); const r2 = await staffToken(env, 'r2@kiva.test', ['health_reviewer']);
    await adm('POST', '/alerts', { id: 'g-saignement', ctx: 'grossesse', level: 'urgence', text: 'Saignement abondant', action: 'Appelez les secours' }, ch.token);
    expect((await adm('POST', '/alerts/g-saignement/publish', {}, ch.token)).status).toBe(422);
    await adm('POST', '/alerts/g-saignement/review', {}, r1.token); await adm('POST', '/alerts/g-saignement/review', {}, r1.token); // doublon sans effet
    expect((await adm('POST', '/alerts/g-saignement/publish', {}, ch.token)).status).toBe(422);
    await adm('POST', '/alerts/g-saignement/review', {}, r2.token);
    expect((await adm('POST', '/alerts/g-saignement/publish', {}, ch.token)).status).toBe(200);
    expect((await env.call('GET', '/v1/catalog/alerts')).body[0]).toMatchObject({ id: 'g-saignement', level: 'urgence' });
  });
  it("numéros d'urgence : publication impossible sans appel de test ; toute modification annule la vérification (CTN-012)", async () => {
    const ch = await staffToken(env, 'ch5@kiva.test', ['resp_editorial']); const ed = await staffToken(env, 'ed5@kiva.test', ['editor']); const rv = await staffToken(env, 'rv5@kiva.test', ['health_reviewer']);
    expect((await adm('POST', '/resources', { id: 'samu', kind: 'urgence', name: 'SAMU', phone: '119', zone: 'National', hours: '24h/24' }, ed.token)).status).toBe(201);
    expect((await adm('POST', '/resources/samu/publish', {}, ch.token)).status).toBe(422);
    expect((await adm('POST', '/resources/samu/verify', {}, rv.token)).status).toBe(400); // l'appel de test doit être attesté
    expect((await adm('POST', '/resources/samu/verify', { testCallDone: true }, rv.token)).status).toBe(200);
    expect((await adm('POST', '/resources/samu/publish', {}, ch.token)).status).toBe(200);
    expect((await env.call('GET', '/v1/catalog/resources')).body[0].verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await adm('PUT', '/resources/samu', { kind: 'urgence', name: 'SAMU', phone: '120', zone: 'National', hours: '24h/24' }, ed.token);
    expect((await env.call('GET', '/v1/catalog/resources')).body).toHaveLength(0); // repassé en brouillon jusqu'à nouvelle vérification
    expect((await adm('GET', '/resources/stale', undefined, ch.token)).status).toBe(200);
  });
  it('paramètres de santé : bornes, proposant ≠ activateur, validation préalable, retour arrière (ADM-004)', async () => {
    const ch = await staffToken(env, 'ch6@kiva.test', ['resp_editorial']); const rv = await staffToken(env, 'rv6@kiva.test', ['health_reviewer']); const tech = await staffToken(env, 'te6@kiva.test', ['admin_tech']);
    expect((await adm('POST', '/params', { key: 'late_days_alert', value: 99 }, ch.token)).body.error).toBe('out_of_bounds');
    expect((await adm('POST', '/params', { key: 'inconnu', value: 1 }, ch.token)).status).toBe(400);
    const p = (await adm('POST', '/params', { key: 'late_days_alert', value: 10 }, ch.token)).body.id;
    expect((await adm('POST', `/params/${p}/activate`, {}, tech.token)).body.error).toBe('validation_required');
    expect((await adm('POST', `/params/${p}/validate`, {}, ch.token)).body.error).toBe('conflict_of_roles');
    expect((await adm('POST', `/params/${p}/validate`, {}, rv.token)).status).toBe(200);
    expect((await adm('POST', `/params/${p}/activate`, {}, tech.token)).status).toBe(200);
    expect((await env.call('GET', '/v1/catalog/manifest')).body.manifest.config.params.late_days_alert).toBe(10);
    const p2 = (await adm('POST', '/params', { key: 'late_days_alert', value: 14 }, ch.token)).body.id; await adm('POST', `/params/${p2}/validate`, {}, rv.token); await adm('POST', `/params/${p2}/activate`, {}, tech.token);
    expect((await adm('POST', `/params/${p}/activate`, {}, tech.token)).status).toBe(200); // retour arrière
    expect((await env.call('GET', '/v1/catalog/manifest')).body.manifest.config.params.late_days_alert).toBe(10);
  });
  it("interrupteurs : ceux qui protègent les signes d'alerte et les urgences ne se coupent jamais (CI-006) ; version minimale ; annonces sans ciblage", async () => {
    const tech = await staffToken(env, 'te7@kiva.test', ['admin_tech']); const ch = await staffToken(env, 'ch7@kiva.test', ['resp_editorial']);
    expect((await adm('PUT', '/flags/alert_signs', { enabled: false }, tech.token)).body.error).toBe('protected_flag');
    expect((await adm('PUT', '/flags/recipes', { enabled: false }, tech.token)).status).toBe(200);
    expect((await env.call('GET', '/v1/catalog/manifest')).body.manifest.config.flags).toMatchObject({ recipes: false, alert_signs: true });
    await adm('PUT', '/config/min-app-version', { version: '0.2.0' }, tech.token); expect((await env.call('GET', '/v1/catalog/manifest')).body.manifest.config.minAppVersion).toBe('0.2.0');
    expect((await adm('POST', '/announcements', { title: 'Mise à jour', body: 'Nouvelle version', parcours: 'grossesse' }, ch.token)).status).toBe(400); // pas de ciblage
    expect((await adm('POST', '/announcements', { title: 'Mise à jour', body: 'Nouvelle version disponible' }, ch.token)).status).toBe(201);
  });
});

describe('retours, signalements, mesures, audit, API', () => {
  it('signalements : file avec priorité aux critiques ; retours anonymes', async () => {
    const ch = await staffToken(env, 'ch8@kiva.test', ['resp_editorial']);
    await env.call('POST', '/v1/content/cycle-regles/report', { reason: 'Information incorrecte' }); await env.call('POST', '/v1/content/cycle-regles/report', { reason: 'Information dangereuse', text: 'conseil risqué' });
    const q = (await adm('GET', '/reports', undefined, ch.token)).body; expect(q[0].critical).toBe(true);
    expect((await adm('POST', `/reports/${q[0].id}/resolve`, { status: 'resolved', resolution: 'Retiré' }, ch.token)).status).toBe(200);
    expect(Object.keys((await env.db.query('SELECT * FROM reports'))[0])).not.toContain('account_id'); // aucun lien avec un compte
  });
  it('mesures : événements et propriétés en liste blanche (ANA-001), agrégats sous seuil masqués (ADM-007)', async () => {
    expect((await env.call('POST', '/v1/analytics', { events: [{ name: 'app_open', props: { platform: 'android' } }] })).status).toBe(202);
    expect((await env.call('POST', '/v1/analytics', { events: [{ name: 'app_open', props: { parcours: 'grossesse' } }] })).status).toBe(400);
    expect((await env.call('POST', '/v1/analytics', { events: [{ name: 'article_view_grossesse' }] })).status).toBe(400);
    const an = await staffToken(env, 'an2@kiva.test', ['analyst']); const s = (await adm('GET', '/stats', undefined, an.token)).body;
    expect(s.events30d.find((e: { name: string }) => e.name === 'app_open').count).toBeNull(); // 1 < seuil de 10
    for (let i = 0; i < 12; i++) await env.call('POST', '/v1/analytics', { events: [{ name: 'app_open' }] });
    expect((await adm('GET', '/stats', undefined, an.token)).body.events30d.find((e: { name: string }) => e.name === 'app_open').count).toBe(13);
  });
  it('journal d\'audit chaîné : vérifiable, toute altération est détectée (ADM-008)', async () => {
    const dpo = await staffToken(env, 'dpo@kiva.test', ['data_officer']);
    expect((await adm('GET', '/audit/verify', undefined, dpo.token)).body.ok).toBe(true);
    await env.db.query("UPDATE audit_log SET action = 'falsifié' WHERE seq = (SELECT min(seq) + 3 FROM audit_log)");
    expect((await adm('GET', '/audit/verify', undefined, dpo.token)).body.ok).toBe(false);
  });
  it('API : OpenAPI publié et couvrant les routes publiques (API-001) ; pas de fuite dans les erreurs (API-005)', async () => {
    const spec = (await env.call('GET', '/openapi.json')).body; expect(Object.keys(spec.paths).length).toBe(Object.keys(PUBLIC_PATHS).length);
    for (const p of ['/v1/auth/login', '/v1/sync/push', '/v1/catalog/manifest', '/v1/me/consents']) expect(Object.keys(spec.paths)).toContain(p);
    const e = await env.call('POST', '/v1/auth/login', { identifier: 'secret-sante@example.org', password: 'x'.repeat(10) }); expect(JSON.stringify(e.body)).not.toContain('secret-sante');
    expect((await env.call('POST', '/v1/auth/login', '{"bad json')).status).toBeGreaterThanOrEqual(400);
  });
});
