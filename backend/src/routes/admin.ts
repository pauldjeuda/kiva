import { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { rebuildManifest } from '../lib/catalog.js';
import { rl, audit, HttpError, loginHash, type Ctx, verifyAuditChain } from '../lib/core.js';
import { authenticateStaff, openStaffSession } from '../lib/auth.js';
import { can, createStaff, need, PERMS, ROLES } from '../lib/staff.js';
const PERM_NAMES = [...new Set(Object.values(PERMS).flat())];
import { DUMMY_HASH, newId, newTotpSecret, normIdentifier, open, passwordProblem, seal, totpValid, verifyPassword, hashPassword } from '../lib/security.js';

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,59}$/);
const body = z.object({ summary: z.string().min(1), frequent: z.string().default(''), consult: z.string().default(''), tips: z.array(z.string()).default([]), ask: z.array(z.string()).default([]) });
const contentIn = z.object({ title: z.string().min(2).max(160), cat: z.string().min(1), category: z.string().min(1), minutes: z.number().int().min(1).max(60).default(3), body, parcours: z.array(z.string()).default([]), sensitive: z.boolean().default(false), risk: z.enum(['standard', 'eleve']).default('standard'), sources: z.string().max(2000).optional(), reviewDue: z.string().date().optional() });
const resourceIn = z.object({ kind: z.enum(['urgence', 'ecoute', 'structure', 'asso']), name: z.string().min(2), phone: z.string().min(3), zone: z.string(), hours: z.string() });
const alertIn = z.object({ ctx: z.enum(['grossesse', 'postpartum', 'perte', 'cycle', 'general']), level: z.enum(['urgence', 'rapide', 'prochain']), text: z.string().min(3), action: z.string().min(3) });
/** Bornes des paramètres de santé (8.6) : une valeur hors bornes est refusée à la proposition. */
export const PARAM_BOUNDS: Record<string, [number, number]> = { cycle_length_min: [15, 30], cycle_length_max: [30, 90], late_days_alert: [1, 30], pregnancy_max_weeks: [40, 46], fertile_before: [3, 7], fertile_after: [0, 3], period_max_days: [5, 14] };

export async function adminRoutes(app: FastifyInstance, ctx: Ctx) {
  const { db } = ctx;
  const pre = { preHandler: async (req: FastifyRequest) => { req.staff = await authenticateStaff(ctx, req); } };
  const A = (req: FastifyRequest) => req.staff!;
  const log = (req: FastifyRequest, action: string, target: string | null) => audit(db, A(req).staffId, action, target);
  const strict = rl(ctx, 8, '1 minute');
  const bump = () => rebuildManifest(ctx);

  /* ───────── Accès (AD-01, AD-02) : mot de passe + second facteur obligatoires (SEC-005, ADM-009) */
  app.post('/auth/login', strict, async (req, reply) => {
    const b = z.object({ email: z.string().max(120).transform(normIdentifier), password: z.string().max(200), totp: z.string().length(6).optional() }).parse(req.body);
    const s = (await db.query<{ id: string; pwd_hash: string; roles: string[]; totp_secret_enc: string | null; totp_enabled: boolean; status: string }>('SELECT id, pwd_hash, roles, totp_secret_enc, totp_enabled, status FROM staff WHERE email = $1', [b.email]))[0];
    const ok = await verifyPassword(b.password, s?.pwd_hash ?? DUMMY_HASH);
    if (!s || !ok || s.status !== 'active') { await audit(db, null, 'staff_login_failed', null); throw new HttpError(401, 'Identifiants incorrects.', 'bad_credentials'); }
    if (!s.totp_secret_enc) { // première connexion : enrôlement du second facteur
      const secret = newTotpSecret(); await db.query('UPDATE staff SET totp_secret_enc = $1 WHERE id = $2', [seal(secret, ctx.config.kek, 'totp:' + s.id), s.id]);
      return reply.code(202).send({ enrollRequired: true, secret, otpauthUrl: `otpauth://totp/KIVA:${b.email}?secret=${secret}&issuer=KIVA` });
    }
    const secret = open(s.totp_secret_enc, ctx.config.kek, 'totp:' + s.id).toString('utf8');
    if (!b.totp) throw new HttpError(401, 'Code du second facteur requis.', 'totp_required');
    if (!totpValid(secret, b.totp)) { await audit(db, s.id, 'staff_totp_failed', null); throw new HttpError(401, 'Identifiants incorrects.', 'bad_credentials'); }
    if (!s.totp_enabled) await db.query('UPDATE staff SET totp_enabled = true WHERE id = $1', [s.id]);
    await audit(db, s.id, 'staff_login', null);
    return { roles: s.roles, ...(await openStaffSession(ctx, s.id, s.roles)) };
  });
  app.post('/auth/logout', pre, async (req) => { await db.query('UPDATE staff_sessions SET revoked_at = now() WHERE id = $1', [A(req).sid]); return { ok: true }; });
  app.get('/me', pre, async (req) => ({ id: A(req).staffId, roles: A(req).roles, permissions: PERM_NAMES.filter((p) => can(A(req).roles, p)) }));

  /* ───────── Rôles et accès (AD-81) */
  app.get('/staff', pre, async (req) => { need(A(req).roles, 'roles.manage'); return db.query('SELECT id, email, roles, status, totp_enabled FROM staff ORDER BY email'); });
  app.post('/staff', pre, async (req, reply) => {
    need(A(req).roles, 'roles.manage');
    const b = z.object({ email: z.string().email(), password: z.string().max(200), roles: z.array(z.enum(ROLES)).min(1) }).parse(req.body);
    const p = passwordProblem(b.password, b.email); if (p) throw new HttpError(400, p, 'weak_password');
    const id = await createStaff(ctx, b.email, b.password, b.roles); await log(req, 'staff_created', id); return reply.code(201).send({ id });
  });
  app.put('/staff/:id/roles', pre, async (req) => {
    need(A(req).roles, 'roles.manage'); const { id } = z.object({ id: z.string() }).parse(req.params); const b = z.object({ roles: z.array(z.enum(ROLES)).min(1) }).parse(req.body);
    if (id === A(req).staffId) throw new HttpError(400, 'Vous ne pouvez pas modifier vos propres rôles.', 'self');
    await db.query('UPDATE staff SET roles = $2 WHERE id = $1', [id, b.roles]); await log(req, 'staff_roles', id); return { ok: true };
  });
  app.delete('/staff/:id', pre, async (req) => {
    need(A(req).roles, 'roles.manage'); const { id } = z.object({ id: z.string() }).parse(req.params);
    if (id === A(req).staffId) throw new HttpError(400, 'Vous ne pouvez pas vous désactiver vous-même.', 'self');
    await db.query("UPDATE staff SET status = 'disabled' WHERE id = $1", [id]); await db.query('UPDATE staff_sessions SET revoked_at = now() WHERE staff_id = $1', [id]); await log(req, 'staff_disabled', id); return { ok: true };
  });

  /* ───────── Contenus (AD-10..AD-16) */
  app.get('/contents', pre, async (req) => { const q = z.object({ status: z.string().optional() }).parse(req.query); return db.query('SELECT id, title, cat, status, risk, author_id, reviewer_id, version, publish_at, review_due, updated_at FROM contents WHERE ($1::text IS NULL OR status = $1) ORDER BY updated_at DESC', [q.status ?? null]); });
  app.get('/contents/:id', pre, async (req) => { const r = (await db.query('SELECT * FROM contents WHERE id = $1', [(req.params as { id: string }).id]))[0]; if (!r) throw new HttpError(404, 'Introuvable.', 'not_found'); return r; });
  const snapshot = async (id: string) => { const r = (await db.query<Record<string, unknown>>('SELECT * FROM contents WHERE id = $1', [id]))[0]; await db.query('INSERT INTO content_versions (content_id, version, snapshot, author_id) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [id, r.version, JSON.stringify(r), r.author_id]); };
  app.post('/contents', pre, async (req, reply) => {
    need(A(req).roles, 'content.write'); const id = slug.parse((req.body as { id?: string })?.id); const c = contentIn.parse(req.body);
    if ((await db.query('SELECT 1 FROM contents WHERE id = $1', [id])).length) throw new HttpError(409, 'Cet identifiant existe déjà.', 'exists');
    await db.query('INSERT INTO contents (id,title,cat,category,minutes,body,parcours,sensitive,risk,sources,author_id,review_due) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', [id, c.title, c.cat, c.category, c.minutes, JSON.stringify(c.body), c.parcours, c.sensitive, c.risk, c.sources ?? null, A(req).staffId, c.reviewDue ?? null]);
    await snapshot(id); await log(req, 'content_created', id); return reply.code(201).send({ id });
  });
  app.put('/contents/:id', pre, async (req) => {
    need(A(req).roles, 'content.write'); const { id } = z.object({ id: slug }).parse(req.params); const c = contentIn.parse(req.body);
    // toute modification d'un contenu relu ou publié le renvoie en rédaction : la relecture est à refaire
    const r = await db.query("UPDATE contents SET title=$2,cat=$3,category=$4,minutes=$5,body=$6,parcours=$7,sensitive=$8,risk=$9,sources=$10,review_due=$11,version=version+1,updated_at=now(), status=CASE WHEN status IN ('published','approved','in_review') THEN 'in_review' ELSE status END, reviewer_id=NULL, reviewed_at=NULL, author_id=COALESCE(author_id,$12) WHERE id=$1 RETURNING id, status", [id, c.title, c.cat, c.category, c.minutes, JSON.stringify(c.body), c.parcours, c.sensitive, c.risk, c.sources ?? null, c.reviewDue ?? null, A(req).staffId]);
    if (!r.length) throw new HttpError(404, 'Introuvable.', 'not_found');
    await snapshot(id); await log(req, 'content_updated', id); await bump(); return { ok: true };
  });
  app.post('/contents/:id/submit', pre, async (req) => {
    need(A(req).roles, 'content.write'); const { id } = z.object({ id: slug }).parse(req.params);
    const r = (await db.query<{ body: { tips?: string[]; consult?: string }; risk: string; sources: string | null; status: string }>('SELECT body, risk, sources, status FROM contents WHERE id = $1', [id]))[0]; if (!r) throw new HttpError(404, 'Introuvable.', 'not_found');
    // champs obligatoires à la publication (CMS-002, CTN-001)
    const missing = [!r.body.consult && 'quand consulter', !(r.body.tips?.length) && 'conseils', r.risk === 'eleve' && !r.sources && 'sources'].filter(Boolean);
    if (missing.length) throw new HttpError(422, `Champs obligatoires manquants : ${missing.join(', ')}.`, 'incomplete');
    await db.query("UPDATE contents SET status = 'in_review', updated_at = now() WHERE id = $1 AND status = 'draft'", [id]); await log(req, 'content_submitted', id); return { ok: true };
  });
  app.post('/contents/:id/review', pre, async (req) => {
    need(A(req).roles, 'content.review'); const { id } = z.object({ id: slug }).parse(req.params); const b = z.object({ approve: z.boolean(), comment: z.string().max(500).default('') }).parse(req.body);
    const r = (await db.query<{ author_id: string | null; status: string }>('SELECT author_id, status FROM contents WHERE id = $1', [id]))[0]; if (!r) throw new HttpError(404, 'Introuvable.', 'not_found');
    if (r.status !== 'in_review') throw new HttpError(409, "Ce contenu n'est pas en relecture.", 'state');
    if (r.author_id === A(req).staffId) throw new HttpError(403, "L'auteur ne peut pas relire son propre contenu (cumul interdit).", 'conflict_of_roles'); // CMS-001, ADM-003
    if (b.approve) await db.query("UPDATE contents SET status='approved', reviewer_id=$2, reviewed_at=now(), updated_at=now() WHERE id=$1", [id, A(req).staffId]);
    else await db.query("UPDATE contents SET status='draft', reviewer_id=NULL, updated_at=now() WHERE id=$1", [id]);
    await log(req, b.approve ? 'content_approved' : 'content_rejected', id); return { ok: true };
  });
  app.post('/contents/:id/publish', pre, async (req) => {
    need(A(req).roles, 'content.publish'); const { id } = z.object({ id: slug }).parse(req.params); const b = z.object({ at: z.string().datetime().optional() }).parse(req.body ?? {});
    const r = (await db.query<{ status: string; author_id: string | null; reviewer_id: string | null }>('SELECT status, author_id, reviewer_id FROM contents WHERE id = $1', [id]))[0]; if (!r) throw new HttpError(404, 'Introuvable.', 'not_found');
    if (r.status !== 'approved' || !r.reviewer_id || r.reviewer_id === r.author_id) throw new HttpError(422, 'Un relecteur santé distinct de l\'auteur doit valider le contenu avant publication.', 'review_required');
    const later = b.at && new Date(b.at) > new Date();
    if (later) await db.query('UPDATE contents SET publish_at = $2 WHERE id = $1', [id, b.at]);
    else { await db.query("UPDATE contents SET status='published', published_at=now(), publish_at=NULL, updated_at=now() WHERE id=$1", [id]); await bump(); }
    await log(req, later ? 'content_scheduled' : 'content_published', id); return { ok: true, scheduled: !!later };
  });
  /** Retrait express (ADM-005, CTN-020) : dépublie, reconstruit le manifeste signé en un geste. */
  app.post('/contents/:id/retract', pre, async (req) => {
    if (!can(A(req).roles, 'content.retract') && !can(A(req).roles, 'retract.urgent')) throw new HttpError(403, 'Accès refusé.', 'forbidden');
    const { id } = z.object({ id: slug }).parse(req.params); const x = await db.query("UPDATE contents SET status='archived', updated_at=now() WHERE id=$1 AND status='published' RETURNING id", [id]);
    if (!x.length) throw new HttpError(404, 'Contenu publié introuvable.', 'not_found'); await bump(); await log(req, 'content_retracted', id); return { ok: true, manifest: (await db.query<{ version: string }>('SELECT version FROM manifests ORDER BY seq DESC LIMIT 1'))[0]?.version };
  });
  app.post('/contents/:id/retract-request', pre, async (req) => { need(A(req).roles, 'retract.request'); const { id } = z.object({ id: slug }).parse(req.params); await db.query("INSERT INTO reports (id, ref, reason, text, critical) VALUES ($1,$2,'Demande de retrait du relecteur santé','',true)", [newId(), id]); await log(req, 'retract_requested', id); return { ok: true }; });
  app.get('/contents/:id/versions', pre, async (req) => db.query('SELECT version, author_id, created_at, snapshot->>\'title\' AS title FROM content_versions WHERE content_id = $1 ORDER BY version DESC', [(req.params as { id: string }).id]));
  app.post('/contents/:id/restore', pre, async (req) => {
    need(A(req).roles, 'content.write'); const { id } = z.object({ id: slug }).parse(req.params); const { version } = z.object({ version: z.number().int() }).parse(req.body);
    const v = (await db.query<{ snapshot: Record<string, unknown> }>('SELECT snapshot FROM content_versions WHERE content_id = $1 AND version = $2', [id, version]))[0]; if (!v) throw new HttpError(404, 'Version introuvable.', 'not_found');
    const s = v.snapshot as { title: string; cat: string; category: string; minutes: number; body: unknown; parcours: string[]; sensitive: boolean; risk: string; sources: string | null };
    await db.query("UPDATE contents SET title=$2,cat=$3,category=$4,minutes=$5,body=$6,parcours=$7,sensitive=$8,risk=$9,sources=$10,version=version+1,status='draft',reviewer_id=NULL,reviewed_at=NULL,updated_at=now() WHERE id=$1", [id, s.title, s.cat, s.category, s.minutes, JSON.stringify(s.body), s.parcours, s.sensitive, s.risk, s.sources]);
    await snapshot(id); await log(req, 'content_restored', `${id}@${version}`); await bump(); return { ok: true };
  });

  /* ───────── Ressources d'urgence (AD-41) */
  app.get('/resources', pre, async () => db.query('SELECT * FROM resources ORDER BY kind, name'));
  app.post('/resources', pre, async (req, reply) => { if (!can(A(req).roles, 'alerts.draft')) throw new HttpError(403, 'Accès refusé.', 'forbidden'); const id = slug.parse((req.body as { id?: string })?.id); const r = resourceIn.parse(req.body); await db.query('INSERT INTO resources (id,kind,name,phone,zone,hours,author_id) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, r.kind, r.name, r.phone, r.zone, r.hours, A(req).staffId]); await log(req, 'resource_created', id); return reply.code(201).send({ id }); });
  app.put('/resources/:id', pre, async (req) => { if (!can(A(req).roles, 'alerts.draft')) throw new HttpError(403, 'Accès refusé.', 'forbidden'); const { id } = z.object({ id: slug }).parse(req.params); const r = resourceIn.extend({ active: z.boolean().default(true) }).parse(req.body);
    // toute modification repasse en brouillon et annule la vérification (CTN-012)
    const x = await db.query("UPDATE resources SET kind=$2,name=$3,phone=$4,zone=$5,hours=$6,active=$7,status='draft',verified_at=NULL,verified_by=NULL,updated_at=now() WHERE id=$1 RETURNING id", [id, r.kind, r.name, r.phone, r.zone, r.hours, r.active]); if (!x.length) throw new HttpError(404, 'Introuvable.', 'not_found'); await log(req, 'resource_updated', id); await bump(); return { ok: true }; });
  app.post('/resources/:id/verify', pre, async (req) => { need(A(req).roles, 'alerts.write'); const { id } = z.object({ id: slug }).parse(req.params); const b = z.object({ testCallDone: z.literal(true, { message: 'Un appel de test est requis.' }) }).parse(req.body); void b; const x = await db.query('UPDATE resources SET verified_at=CURRENT_DATE, verified_by=$2, updated_at=now() WHERE id=$1 RETURNING id', [id, A(req).staffId]); if (!x.length) throw new HttpError(404, 'Introuvable.', 'not_found'); await log(req, 'resource_verified', id); return { ok: true }; });
  app.post('/resources/:id/publish', pre, async (req) => { need(A(req).roles, 'alerts.write'); const { id } = z.object({ id: slug }).parse(req.params); const r = (await db.query<{ verified_at: string | null }>('SELECT verified_at FROM resources WHERE id=$1', [id]))[0]; if (!r) throw new HttpError(404, 'Introuvable.', 'not_found'); if (!r.verified_at) throw new HttpError(422, 'Un numéro ne peut être publié sans appel de test vérifié.', 'verification_required'); await db.query("UPDATE resources SET status='published', updated_at=now() WHERE id=$1", [id]); await log(req, 'resource_published', id); await bump(); return { ok: true }; });
  app.get('/resources/stale', pre, async () => db.query("SELECT id, name, verified_at FROM resources WHERE status='published' AND active AND (verified_at IS NULL OR verified_at < CURRENT_DATE - 180)")); // OBS-003 : alerte éditoriale

  /* ───────── Signes d'alerte (AD-40) : deux relecteurs distincts de l'auteur (CTN-010) */
  app.get('/alerts', pre, async () => db.query('SELECT * FROM alert_rules ORDER BY ctx, level, id'));
  app.post('/alerts', pre, async (req, reply) => { if (!can(A(req).roles, 'alerts.draft')) throw new HttpError(403, 'Accès refusé.', 'forbidden'); const id = slug.parse((req.body as { id?: string })?.id); const a = alertIn.parse(req.body); await db.query('INSERT INTO alert_rules (id,ctx,level,text,action,author_id) VALUES ($1,$2,$3,$4,$5,$6)', [id, a.ctx, a.level, a.text, a.action, A(req).staffId]); await log(req, 'alert_created', id); return reply.code(201).send({ id }); });
  app.put('/alerts/:id', pre, async (req) => { if (!can(A(req).roles, 'alerts.draft')) throw new HttpError(403, 'Accès refusé.', 'forbidden'); const { id } = z.object({ id: slug }).parse(req.params); const a = alertIn.extend({ active: z.boolean().default(true) }).parse(req.body); const x = await db.query("UPDATE alert_rules SET ctx=$2,level=$3,text=$4,action=$5,active=$6,status='draft',reviews='{}',updated_at=now() WHERE id=$1 RETURNING id", [id, a.ctx, a.level, a.text, a.action, a.active]); if (!x.length) throw new HttpError(404, 'Introuvable.', 'not_found'); await log(req, 'alert_updated', id); await bump(); return { ok: true }; });
  app.post('/alerts/:id/review', pre, async (req) => { need(A(req).roles, 'alerts.review'); const { id } = z.object({ id: slug }).parse(req.params); const r = (await db.query<{ author_id: string | null; reviews: string[] }>('SELECT author_id, reviews FROM alert_rules WHERE id=$1', [id]))[0]; if (!r) throw new HttpError(404, 'Introuvable.', 'not_found'); if (r.author_id === A(req).staffId) throw new HttpError(403, "L'auteur ne peut pas relire sa propre règle.", 'conflict_of_roles'); if (r.reviews.includes(A(req).staffId)) return { ok: true, reviews: r.reviews.length }; await db.query('UPDATE alert_rules SET reviews = array_append(reviews, $2) WHERE id = $1', [id, A(req).staffId]); await log(req, 'alert_reviewed', id); return { ok: true, reviews: r.reviews.length + 1 }; });
  app.post('/alerts/:id/publish', pre, async (req) => { need(A(req).roles, 'alerts.write'); const { id } = z.object({ id: slug }).parse(req.params); const r = (await db.query<{ author_id: string | null; reviews: string[] }>('SELECT author_id, reviews FROM alert_rules WHERE id=$1', [id]))[0]; if (!r) throw new HttpError(404, 'Introuvable.', 'not_found'); const valid = new Set(r.reviews.filter((x) => x !== r.author_id)); if (valid.size < 2) throw new HttpError(422, 'Deux professionnels de santé distincts de l\'auteur doivent relire ce signe d\'alerte avant publication.', 'review_required'); await db.query("UPDATE alert_rules SET status='published', published_at=now(), updated_at=now() WHERE id=$1", [id]); await log(req, 'alert_published', id); await bump(); return { ok: true }; });

  /* ───────── Paramètres de santé (AD-50) : bornes, double approbation, activation, retour arrière (ADM-004) */
  app.get('/params', pre, async (req) => { if (!can(A(req).roles, 'params.propose') && !can(A(req).roles, 'params.activate')) throw new HttpError(403, 'Accès refusé.', 'forbidden'); return db.query('SELECT * FROM health_params ORDER BY key, created_at DESC'); });
  app.post('/params', pre, async (req, reply) => {
    need(A(req).roles, 'params.propose'); const b = z.object({ key: z.string(), value: z.number() }).parse(req.body); const bounds = PARAM_BOUNDS[b.key];
    if (!bounds) throw new HttpError(400, 'Paramètre inconnu.', 'unknown_param'); if (b.value < bounds[0] || b.value > bounds[1]) throw new HttpError(422, `Valeur hors bornes (${bounds[0]} à ${bounds[1]}).`, 'out_of_bounds');
    const id = newId(); await db.query('INSERT INTO health_params (id, key, value, proposed_by) VALUES ($1,$2,$3,$4)', [id, b.key, JSON.stringify(b.value), A(req).staffId]); await log(req, 'param_proposed', `${b.key}=${b.value}`); return reply.code(201).send({ id });
  });
  app.post('/params/:id/validate', pre, async (req) => { need(A(req).roles, 'params.propose'); const { id } = req.params as { id: string }; const p = (await db.query<{ proposed_by: string; status: string }>('SELECT proposed_by, status FROM health_params WHERE id=$1', [id]))[0]; if (!p) throw new HttpError(404, 'Introuvable.', 'not_found'); if (p.proposed_by === A(req).staffId) throw new HttpError(403, 'Le proposant ne peut pas valider sa propre proposition.', 'conflict_of_roles'); if (p.status !== 'proposed') throw new HttpError(409, 'État incompatible.', 'state'); await db.query("UPDATE health_params SET status='validated', validated_by=$2 WHERE id=$1", [id, A(req).staffId]); await log(req, 'param_validated', id); return { ok: true }; });
  app.post('/params/:id/activate', pre, async (req) => { need(A(req).roles, 'params.activate'); const { id } = req.params as { id: string }; const p = (await db.query<{ key: string; proposed_by: string; status: string }>('SELECT key, proposed_by, status FROM health_params WHERE id=$1', [id]))[0]; if (!p) throw new HttpError(404, 'Introuvable.', 'not_found'); if (p.proposed_by === A(req).staffId) throw new HttpError(403, "Proposition et activation d'un même paramètre ne peuvent pas être cumulées.", 'conflict_of_roles'); if (!['validated', 'superseded'].includes(p.status)) throw new HttpError(422, 'Le paramètre doit être validé avant activation.', 'validation_required');
    await db.tx(async (q) => { await q("UPDATE health_params SET status='superseded' WHERE key=$1 AND status='active'", [p.key]); await q("UPDATE health_params SET status='active', activated_by=$2, activated_at=now() WHERE id=$1", [id, A(req).staffId]); }); await log(req, 'param_activated', id); await bump(); return { ok: true }; }); // retour arrière = réactiver une version précédente (« superseded »)

  /* ───────── Configuration (AD-51) et annonces (AD-53) */
  app.get('/flags', pre, async (req) => { need(A(req).roles, 'flags.write'); return db.query('SELECT key, enabled, protected FROM feature_flags ORDER BY key'); });
  app.put('/flags/:key', pre, async (req) => { need(A(req).roles, 'flags.write'); const { key } = req.params as { key: string }; const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body);
    const f = (await db.query<{ protected: boolean }>('SELECT protected FROM feature_flags WHERE key=$1', [key]))[0]; if (!f) throw new HttpError(404, 'Introuvable.', 'not_found');
    if (f.protected && !enabled) throw new HttpError(422, "Cet interrupteur ne peut jamais être désactivé : il protège l'accès aux signes d'alerte et aux ressources d'urgence.", 'protected_flag'); // CI-006
    await db.query('UPDATE feature_flags SET enabled=$2, updated_at=now() WHERE key=$1', [key, enabled]); await log(req, `flag_${enabled ? 'on' : 'off'}`, key); await bump(); return { ok: true }; });
  app.put('/config/min-app-version', pre, async (req) => { need(A(req).roles, 'flags.write'); const { version } = z.object({ version: z.string().regex(/^\d+\.\d+\.\d+$/) }).parse(req.body); await db.query("INSERT INTO app_config (key, value) VALUES ('min_app_version', $1) ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = now()", [JSON.stringify(version)]); await log(req, 'min_version', version); await bump(); return { ok: true }; });
  app.post('/announcements', pre, async (req, reply) => { need(A(req).roles, 'announce.write'); const b = z.object({ title: z.string().min(2).max(80), body: z.string().min(2).max(400) }).strict().parse(req.body); // aucun ciblage possible (ADM-011)
    const id = newId(); await db.query('INSERT INTO announcements (id,title,body,created_by) VALUES ($1,$2,$3,$4)', [id, b.title, b.body, A(req).staffId]); await log(req, 'announcement_created', id); await bump(); return reply.code(201).send({ id }); });
  app.delete('/announcements/:id', pre, async (req) => { need(A(req).roles, 'announce.write'); await db.query('UPDATE announcements SET active=false WHERE id=$1', [(req.params as { id: string }).id]); await bump(); return { ok: true }; });

  /* ───────── Comptes (état technique seulement), droits, signalements */
  app.get('/accounts/lookup', pre, async (req) => { need(A(req).roles, 'accounts.read'); const q = z.object({ identifier: z.string().transform(normIdentifier) }).parse(req.query);
    const a = (await db.query<{ id: string; status: string; kind: string; created_at: string; last_active: string; devices: string }>('SELECT a.id, a.status, a.kind, a.created_at, a.last_active::text, (SELECT count(*) FROM devices d WHERE d.account_id = a.id)::text AS devices FROM accounts a WHERE a.login_hash = $1', [loginHash(ctx, q.identifier)]))[0];
    if (!a) throw new HttpError(404, 'Compte introuvable.', 'not_found'); await log(req, 'account_lookup', a.id); return { id: a.id, status: a.status, kind: a.kind, createdAt: a.created_at, lastActive: a.last_active, devices: Number(a.devices) }; }); // ADM-006 : aucune donnée de santé, aucune usurpation
  app.post('/accounts/:id/suspend', pre, async (req) => { need(A(req).roles, 'accounts.suspend'); const { id } = req.params as { id: string }; const { suspend } = z.object({ suspend: z.boolean() }).parse(req.body); await db.query("UPDATE accounts SET status=$2 WHERE id=$1 AND status IN ('active','suspended')", [id, suspend ? 'suspended' : 'active']); if (suspend) await db.query('UPDATE sessions SET revoked_at = now() WHERE account_id = $1', [id]); await log(req, suspend ? 'account_suspended' : 'account_restored', id); return { ok: true }; });
  app.get('/rights', pre, async (req) => { need(A(req).roles, 'rights.handle'); const q = z.object({ status: z.string().default('open') }).parse(req.query); return db.query('SELECT id, type, status, requested_at, due_at, closed_at FROM rights_requests WHERE status = $1 ORDER BY due_at', [q.status]); });
  app.post('/rights/:id/close', pre, async (req) => { need(A(req).roles, 'rights.handle'); await db.query("UPDATE rights_requests SET status='done', closed_at=now() WHERE id=$1", [(req.params as { id: string }).id]); await log(req, 'right_closed', (req.params as { id: string }).id); return { ok: true }; });
  app.get('/reports', pre, async (req) => { need(A(req).roles, 'reports.handle'); const q = z.object({ status: z.enum(['open', 'resolved', 'rejected']).default('open') }).parse(req.query); return db.query('SELECT id, ref, reason, text, critical, status, resolution, created_at FROM reports WHERE status = $1 ORDER BY critical DESC, created_at', [q.status]); });
  app.post('/reports/:id/resolve', pre, async (req) => { need(A(req).roles, 'reports.handle'); const { id } = req.params as { id: string }; const b = z.object({ status: z.enum(['resolved', 'rejected']), resolution: z.string().max(500).default('') }).parse(req.body); const x = await db.query("UPDATE reports SET status=$2, resolution=$3, resolved_at=now() WHERE id=$1 AND status='open' RETURNING id", [id, b.status, b.resolution]); if (!x.length) throw new HttpError(404, 'Signalement introuvable ou déjà traité.', 'not_found'); await log(req, `report_${b.status}`, id); return { ok: true }; });

  /* ───────── Pilotage (agrégats avec seuil minimal d'effectif, aucun export brut : ADM-007) */
  app.get('/stats', pre, async (req) => { need(A(req).roles, 'dashboards.read'); const min = ctx.config.minCohort; const mask = (n: number) => (n < min ? null : n);
    const [u, ev, fb, rp] = await Promise.all([db.query<{ n: string }>("SELECT count(*)::text n FROM accounts WHERE status = 'active'"), db.query<{ name: string; n: string }>("SELECT name, count(*)::text n FROM analytics_events WHERE day > CURRENT_DATE - 30 GROUP BY name ORDER BY name"), db.query<{ ref: string; yes: string; total: string }>('SELECT ref, count(*) FILTER (WHERE helpful)::text yes, count(*)::text total FROM feedback GROUP BY ref'), db.query<{ n: string }>("SELECT count(*)::text n FROM reports WHERE status='open'")]);
    return { minCohort: min, accounts: mask(Number(u[0].n)), events30d: ev.map((e) => ({ name: e.name, count: mask(Number(e.n)) })), contentFeedback: fb.map((f) => ({ ref: f.ref, helpfulPct: Number(f.total) < min ? null : Math.round((Number(f.yes) / Number(f.total)) * 100), responses: mask(Number(f.total)) })), openReports: Number(rp[0].n) }; });
  app.get('/audit', pre, async (req) => { need(A(req).roles, 'audit.read'); return db.query('SELECT seq, actor, action, target, at FROM audit_log ORDER BY seq DESC LIMIT 200'); });
  app.get('/audit/verify', pre, async (req) => { need(A(req).roles, 'audit.read'); return verifyAuditChain(db); });
  void hashPassword;
}
