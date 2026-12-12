import { FastifyInstance } from 'fastify';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { HttpError, type Ctx } from '../app.js';

const artOut = (r: Record<string, unknown>) => ({ id: r.id, title: r.title, cat: r.cat, category: r.category, minutes: r.minutes, ...(r.body as object), parcours: r.parcours, sensitive: r.sensitive, reviewed: !!r.reviewed_at, reviewer: r.reviewer ?? null, sources: r.sources ?? null, version: r.version, updatedAt: r.updated_at });

/** Contenus éditoriaux publics : seuls les contenus publiés sont servis. L'app garde une copie hors ligne. */
export async function contentRoutes(app: FastifyInstance, ctx: Ctx) {
  const { db } = ctx;
  app.get('/content/manifest', async () => {
    const [a, r, s] = await Promise.all([
      db.query<{ n: string; m: string | null }>("SELECT count(*)::text n, max(updated_at)::text m FROM articles WHERE status='published'"),
      db.query<{ n: string; m: string | null }>('SELECT count(*)::text n, max(updated_at)::text m FROM resources WHERE active'),
      db.query<{ n: string; m: string | null }>('SELECT count(*)::text n, max(updated_at)::text m FROM alert_signs WHERE active'),
    ]);
    const version = createHash('sha1').update(JSON.stringify([a[0], r[0], s[0]])).digest('hex').slice(0, 12);
    return { version, articles: Number(a[0].n), resources: Number(r[0].n), alerts: Number(s[0].n) };
  });

  app.get('/content/articles', async (req) => {
    const q = z.object({ since: z.string().datetime().optional(), parcours: z.string().optional(), cat: z.string().optional() }).parse(req.query);
    const rows = await db.query("SELECT * FROM articles WHERE status='published' AND ($1::timestamptz IS NULL OR updated_at > $1) AND ($2::text IS NULL OR $2 = ANY(parcours) OR cardinality(parcours) = 0) AND ($3::text IS NULL OR cat = $3) ORDER BY title", [q.since ?? null, q.parcours ?? null, q.cat ?? null]);
    return rows.map(artOut);
  });
  app.get('/content/articles/:id', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const r = (await db.query("SELECT * FROM articles WHERE id = $1 AND status='published'", [id]))[0];
    if (!r) throw new HttpError(404, 'Contenu introuvable.', 'not_found');
    return artOut(r);
  });
  app.get('/content/resources', async () => (await db.query<Record<string, unknown>>('SELECT id, kind, name, phone, zone, hours, verified_at::text AS verified_at FROM resources WHERE active ORDER BY kind, name')).map((r) => ({ id: r.id, kind: r.kind, name: r.name, phone: r.phone, zone: r.zone, hours: r.hours, verified: r.verified_at ? String(r.verified_at) : null })));
  app.get('/content/alerts', async () => (await db.query<Record<string, unknown>>('SELECT * FROM alert_signs WHERE active ORDER BY ctx, level, id')).map((r) => ({ id: r.id, ctx: r.ctx, level: r.level, text: r.text, action: r.action, reviewed: !!r.reviewed_at })));
}
