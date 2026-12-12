import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { HttpError, type Ctx, type Guard } from '../app.js';

const slug = z.string().regex(/^[a-z0-9-]{2,60}$/);
const articleBody = z.object({ summary: z.string(), frequent: z.string().default(''), consult: z.string().default(''), tips: z.array(z.string()).default([]), ask: z.array(z.string()).default([]) });
const article = z.object({ id: slug, title: z.string().min(2).max(160), cat: z.string(), category: z.string(), minutes: z.number().int().min(1).max(60).default(3), body: articleBody, parcours: z.array(z.string()).default([]), sensitive: z.boolean().default(false), sources: z.string().optional() });
const resource = z.object({ id: slug, kind: z.enum(['urgence', 'ecoute', 'structure', 'asso']), name: z.string().min(2), phone: z.string().min(3), zone: z.string(), hours: z.string() });
const alertSign = z.object({ id: slug, ctx: z.enum(['grossesse', 'postpartum', 'perte', 'cycle', 'general']), level: z.enum(['urgence', 'rapide', 'prochain']), text: z.string().min(3), action: z.string().min(3) });

/** Back-office éditorial (cahier vol. 8). editor : contenus et signalements ; admin : en plus, utilisateurs et statistiques. */
export async function adminRoutes(app: FastifyInstance, ctx: Ctx, guard: Guard) {
  const { db } = ctx;
  const ed = { preHandler: guard(['editor']) };
  const adm = { preHandler: guard(['admin']) };
  const audit = (req: { auth?: { userId: string } }, action: string, target: string) => db.query('INSERT INTO audit_log (actor, action, target) VALUES ($1,$2,$3)', [req.auth?.userId ?? null, action, target]);

  // — Articles
  app.get('/admin/articles', ed, async (req) => { const q = z.object({ status: z.string().optional() }).parse(req.query); return db.query('SELECT id, title, cat, status, reviewer, reviewed_at, version, updated_at FROM articles WHERE ($1::text IS NULL OR status = $1) ORDER BY updated_at DESC', [q.status ?? null]); });
  app.get('/admin/articles/:id', ed, async (req) => { const r = (await db.query('SELECT * FROM articles WHERE id=$1', [(req.params as { id: string }).id]))[0]; if (!r) throw new HttpError(404, 'Introuvable.', 'not_found'); return r; });
  app.post('/admin/articles', ed, async (req, reply) => {
    const a = article.parse(req.body);
    if ((await db.query('SELECT 1 FROM articles WHERE id=$1', [a.id])).length) throw new HttpError(409, 'Cet identifiant existe déjà.', 'exists');
    await db.query("INSERT INTO articles (id,title,cat,category,minutes,body,parcours,sensitive,sources) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [a.id, a.title, a.cat, a.category, a.minutes, JSON.stringify(a.body), a.parcours, a.sensitive, a.sources ?? null]);
    await audit(req, 'article_created', a.id); return reply.code(201).send({ id: a.id });
  });
  app.put('/admin/articles/:id', ed, async (req) => {
    const { id } = z.object({ id: slug }).parse(req.params); const a = article.omit({ id: true }).parse(req.body);
    // toute modification d'un contenu publié le renvoie en relecture
    const r = await db.query("UPDATE articles SET title=$2,cat=$3,category=$4,minutes=$5,body=$6,parcours=$7,sensitive=$8,sources=$9,version=version+1,updated_at=now(), status=CASE WHEN status='published' THEN 'in_review' ELSE status END, reviewed_at=NULL WHERE id=$1 RETURNING id", [id, a.title, a.cat, a.category, a.minutes, JSON.stringify(a.body), a.parcours, a.sensitive, a.sources ?? null]);
    if (!r.length) throw new HttpError(404, 'Introuvable.', 'not_found'); await audit(req, 'article_updated', id); return { ok: true };
  });
  app.post('/admin/articles/:id/transition', ed, async (req) => {
    const { id } = z.object({ id: slug }).parse(req.params); const b = z.object({ status: z.enum(['draft', 'in_review', 'published', 'archived']), reviewer: z.string().min(2).max(120).optional() }).parse(req.body);
    const cur = (await db.query<{ status: string; reviewer: string | null; reviewed_at: string | null }>('SELECT status, reviewer, reviewed_at FROM articles WHERE id=$1', [id]))[0];
    if (!cur) throw new HttpError(404, 'Introuvable.', 'not_found');
    if (b.status === 'published') {
      // règle de sécurité : pas de publication sans relecteur nommé (cahier D-11)
      const reviewer = b.reviewer ?? cur.reviewer;
      if (!reviewer) throw new HttpError(422, 'Un relecteur (professionnel de santé) doit être renseigné avant publication.', 'review_required');
      await db.query("UPDATE articles SET status='published', reviewer=$2, reviewed_at=now(), updated_at=now() WHERE id=$1", [id, reviewer]);
    } else await db.query('UPDATE articles SET status=$2, updated_at=now() WHERE id=$1', [id, b.status]);
    await audit(req, `article_${b.status}`, id); return { ok: true };
  });

  // — Ressources et numéros d'urgence
  app.get('/admin/resources', ed, async () => db.query('SELECT * FROM resources ORDER BY kind, name'));
  app.post('/admin/resources', ed, async (req, reply) => { const r = resource.parse(req.body); await db.query('INSERT INTO resources (id,kind,name,phone,zone,hours) VALUES ($1,$2,$3,$4,$5,$6)', [r.id, r.kind, r.name, r.phone, r.zone, r.hours]); await audit(req, 'resource_created', r.id); return reply.code(201).send({ id: r.id }); });
  app.put('/admin/resources/:id', ed, async (req) => { const { id } = z.object({ id: slug }).parse(req.params); const r = resource.omit({ id: true }).extend({ active: z.boolean().default(true) }).parse(req.body); const x = await db.query('UPDATE resources SET kind=$2,name=$3,phone=$4,zone=$5,hours=$6,active=$7,verified_at=NULL,updated_at=now() WHERE id=$1 RETURNING id', [id, r.kind, r.name, r.phone, r.zone, r.hours, r.active]); if (!x.length) throw new HttpError(404, 'Introuvable.', 'not_found'); await audit(req, 'resource_updated', id); return { ok: true }; });
  app.post('/admin/resources/:id/verify', ed, async (req) => { const { id } = z.object({ id: slug }).parse(req.params); const x = await db.query('UPDATE resources SET verified_at=CURRENT_DATE, updated_at=now() WHERE id=$1 RETURNING id', [id]); if (!x.length) throw new HttpError(404, 'Introuvable.', 'not_found'); await audit(req, 'resource_verified', id); return { ok: true }; });
  app.delete('/admin/resources/:id', ed, async (req) => { const { id } = z.object({ id: slug }).parse(req.params); await db.query('DELETE FROM resources WHERE id=$1', [id]); await audit(req, 'resource_deleted', id); return { ok: true }; });

  // — Signes d'alerte
  app.get('/admin/alerts', ed, async () => db.query('SELECT * FROM alert_signs ORDER BY ctx, level'));
  app.post('/admin/alerts', ed, async (req, reply) => { const a = alertSign.parse(req.body); await db.query('INSERT INTO alert_signs (id,ctx,level,text,action) VALUES ($1,$2,$3,$4,$5)', [a.id, a.ctx, a.level, a.text, a.action]); await audit(req, 'alert_created', a.id); return reply.code(201).send({ id: a.id }); });
  app.post('/admin/alerts/:id/review', ed, async (req) => { const { id } = z.object({ id: slug }).parse(req.params); await db.query('UPDATE alert_signs SET reviewed_at=now(), updated_at=now() WHERE id=$1', [id]); await audit(req, 'alert_reviewed', id); return { ok: true }; });
  app.put('/admin/alerts/:id', ed, async (req) => { const { id } = z.object({ id: slug }).parse(req.params); const a = alertSign.omit({ id: true }).extend({ active: z.boolean().default(true) }).parse(req.body); const x = await db.query('UPDATE alert_signs SET ctx=$2,level=$3,text=$4,action=$5,active=$6,reviewed_at=NULL,updated_at=now() WHERE id=$1 RETURNING id', [id, a.ctx, a.level, a.text, a.action, a.active]); if (!x.length) throw new HttpError(404, 'Introuvable.', 'not_found'); await audit(req, 'alert_updated', id); return { ok: true }; });

  // — Signalements
  app.get('/admin/reports', ed, async (req) => { const q = z.object({ status: z.enum(['open', 'resolved', 'rejected']).default('open') }).parse(req.query); return db.query('SELECT id, ref, reason, text, status, resolution, created_at FROM content_reports WHERE status=$1 ORDER BY created_at', [q.status]); });
  app.post('/admin/reports/:id/resolve', ed, async (req) => { const { id } = req.params as { id: string }; const b = z.object({ status: z.enum(['resolved', 'rejected']), resolution: z.string().max(500).default('') }).parse(req.body); const x = await db.query("UPDATE content_reports SET status=$2, resolution=$3, resolved_at=now() WHERE id=$1 AND status='open' RETURNING id", [id, b.status, b.resolution]); if (!x.length) throw new HttpError(404, 'Signalement introuvable ou déjà traité.', 'not_found'); await audit(req, `report_${b.status}`, id); return { ok: true }; });

  // — Pilotage (admin)
  app.get('/admin/stats', adm, async () => {
    const [u, s, rp, fb, ev] = await Promise.all([
      db.query<{ n: string }>('SELECT count(*)::text n FROM users WHERE role = \'user\''), db.query<{ n: string }>('SELECT count(*)::text n FROM sessions WHERE revoked_at IS NULL AND expires_at > now()'),
      db.query<{ n: string }>("SELECT count(*)::text n FROM content_reports WHERE status='open'"),
      db.query<{ ref: string; yes: string; total: string }>('SELECT ref, count(*) FILTER (WHERE helpful)::text yes, count(*)::text total FROM feedback GROUP BY ref ORDER BY count(*) DESC LIMIT 20'),
      db.query<{ name: string; n: string }>("SELECT name, count(*)::text n FROM analytics_events WHERE day > CURRENT_DATE - 30 GROUP BY name ORDER BY name"),
    ]);
    return { users: Number(u[0].n), activeSessions: Number(s[0].n), openReports: Number(rp[0].n), feedback: fb, events30d: ev };
  });
  app.post('/admin/users/:id/role', adm, async (req) => { const { id } = z.object({ id: z.string() }).parse(req.params); const b = z.object({ role: z.enum(['user', 'editor', 'admin']) }).parse(req.body); if (id === req.auth!.userId) throw new HttpError(400, 'Vous ne pouvez pas modifier votre propre rôle.', 'self'); const x = await db.query('UPDATE users SET role=$2 WHERE id=$1 RETURNING id', [id, b.role]); if (!x.length) throw new HttpError(404, 'Introuvable.', 'not_found'); await audit(req, `role_${b.role}`, id); return { ok: true }; });
  app.get('/admin/audit', adm, async () => db.query('SELECT actor, action, target, at FROM audit_log ORDER BY id DESC LIMIT 200'));
}
