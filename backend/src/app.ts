import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { Ctx, HttpError } from './lib/core.js';
import { authRoutes } from './routes/auth.js';
import { meRoutes } from './routes/me.js';
import { syncRoutes } from './routes/sync.js';
import { catalogRoutes } from './routes/content.js';
import { feedbackRoutes } from './routes/feedback.js';
import { adminRoutes } from './routes/admin.js';
import { openapi } from './openapi.js';

export type { Ctx };
export { HttpError };

export async function buildApp(ctx: Ctx): Promise<FastifyInstance> {
  // OBS-001 : jamais de corps de requête ni d'en-tête d'autorisation dans les journaux
  const app = Fastify({ logger: ctx.config.env === 'test' ? false : { level: 'info', redact: ['req.headers.authorization', 'req.headers.cookie'], serializers: { req: (r) => ({ method: r.method, url: String(r.url).split('?')[0] }) } }, bodyLimit: 1024 * 1024, trustProxy: true });
  await app.register(helmet);
  await app.register(cors, { origin: ctx.config.corsOrigins.length ? ctx.config.corsOrigins : false, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => { try { done(null, body ? JSON.parse(body as string) : {}); } catch { done(new HttpError(400, 'JSON invalide.', 'bad_json'), undefined); } });

  app.setErrorHandler((err: Error & { statusCode?: number }, _req, reply) => {
    if (err instanceof ZodError) return reply.code(400).send({ error: 'validation', message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.code, message: err.message });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: 'request', message: err.message });
    app.log.error({ err: { name: err.name } }, 'erreur interne'); // pas de message ni de pile : ils pourraient contenir des données
    return reply.code(500).send({ error: 'internal', message: 'Une erreur est survenue.' });
  });
  app.setNotFoundHandler((_r, reply) => reply.code(404).send({ error: 'not_found', message: 'Route inconnue.' }));

  app.get('/health', async () => ({ ok: true }));
  app.get('/ready', async () => { await ctx.db.query('SELECT 1'); return { ok: true }; });
  app.get('/openapi.json', async () => openapi());

  // API publique v1
  await app.register(async (v1) => { await authRoutes(v1, ctx); await meRoutes(v1, ctx); await syncRoutes(v1, ctx); await catalogRoutes(v1, ctx); await feedbackRoutes(v1, ctx); }, { prefix: '/v1' });
  // API d'administration : séparée, authentification renforcée (second facteur), sessions courtes
  await app.register(async (adm) => { await adminRoutes(adm, ctx); }, { prefix: '/admin/v1' });
  return app;
}
