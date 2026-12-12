import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { articleOut, currentManifest, liveAlerts, liveArticles, liveResources, searchArticles } from '../lib/catalog.js';
import { rl, HttpError, type Ctx } from '../lib/core.js';
import { publicKeyB64 } from '../lib/security.js';

/** Catalogue en lecture seule (cahier 5.4.3) : manifeste signé, éléments avec validation par empreinte, recherche en ligne. */
export async function catalogRoutes(app: FastifyInstance, ctx: Ctx) {
  const etag = (v: string) => `"${createHash('sha1').update(v).digest('hex').slice(0, 20)}"`;
  const cached = <T>(req: { headers: Record<string, unknown> }, reply: { header: (k: string, v: string) => unknown; code: (n: number) => { send: (b?: unknown) => unknown } }, tag: string, body: T) => {
    reply.header('etag', tag); reply.header('cache-control', 'public, max-age=60');
    if (req.headers['if-none-match'] === tag) return reply.code(304).send(); return body;
  };
  app.get('/catalog/key', async () => ({ alg: 'Ed25519', publicKey: publicKeyB64(ctx.config.signingSeed), format: 'spki-der-base64url', signedOver: 'JSON canonique (clés triées) du champ manifest' }));
  app.get('/catalog/manifest', async (req, reply) => { const m = await currentManifest(ctx); return cached(req, reply, etag(m.version), { manifest: m.body, signature: m.signature }); });
  app.get('/catalog/items', async (req) => {
    const q = z.object({ cursor: z.string().optional(), limit: z.coerce.number().int().min(1).max(100).default(50), parcours: z.string().optional(), cat: z.string().optional() }).parse(req.query);
    const all = (await liveArticles(ctx)).map(articleOut).filter((a) => (!q.cat || a.cat === q.cat) && (!q.parcours || !a.parcours.length || a.parcours.includes(q.parcours)));
    const start = q.cursor ? all.findIndex((a) => a.id === q.cursor) + 1 : 0; const page = all.slice(start, start + q.limit);
    return { items: page, nextCursor: start + q.limit < all.length ? page.at(-1)?.id ?? null : null };
  });
  app.get('/catalog/items/:id', async (req, reply) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const r = (await liveArticles(ctx)).find((a) => a.id === id); if (!r) throw new HttpError(404, 'Contenu introuvable.', 'not_found');
    return cached(req, reply, etag(`${r.id}:${r.version}`), articleOut(r));
  });
  app.get('/catalog/resources', async () => liveResources(ctx));
  app.get('/catalog/alerts', async () => liveAlerts(ctx));
  app.get('/catalog/search', rl(ctx, 60, '1 minute'), async (req) => {
    const { q } = z.object({ q: z.string().min(2).max(80) }).parse(req.query);
    return { results: searchArticles((await liveArticles(ctx)).map(articleOut), q) }; // la requête n'est ni journalisée ni rattachée à un compte
  });
}
