import Fastify, { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { Config } from './config.js';
import { Db } from './db.js';
import { Mailer } from './lib/mailer.js';
import { authRoutes } from './routes/auth.js';
import { meRoutes } from './routes/me.js';
import { syncRoutes } from './routes/sync.js';
import { contentRoutes } from './routes/content.js';
import { feedbackRoutes } from './routes/feedback.js';
import { adminRoutes } from './routes/admin.js';
import { authenticate } from './lib/auth.js';

export interface Ctx { config: Config; db: Db; mailer: Mailer }
declare module 'fastify' { interface FastifyRequest { auth?: { userId: string; sid: string; role: 'user' | 'editor' | 'admin' } } }

export class HttpError extends Error { constructor(public status: number, message: string, public code = 'error') { super(message); } }

export async function buildApp(ctx: Ctx): Promise<FastifyInstance> {
  const app = Fastify({ logger: ctx.config.env === 'test' ? false : { level: 'info', redact: ['req.headers.authorization'] }, bodyLimit: 5 * 1024 * 1024, trustProxy: true });
  await app.register(helmet);
  await app.register(cors, { origin: ctx.config.corsOrigins.length ? ctx.config.corsOrigins : false, methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  await app.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  app.setErrorHandler((err: Error & { statusCode?: number }, _req, reply) => {
    if (err instanceof ZodError) return reply.code(400).send({ error: 'validation', message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    if (err instanceof HttpError) return reply.code(err.status).send({ error: err.code, message: err.message });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: 'request', message: err.message });
    app.log.error(err); return reply.code(500).send({ error: 'internal', message: 'Une erreur est survenue.' });
  });
  app.setNotFoundHandler((_r, reply) => reply.code(404).send({ error: 'not_found', message: 'Route inconnue.' }));

  app.get('/health', async () => ({ ok: true }));
  app.get('/ready', async () => { await ctx.db.query('SELECT 1'); return { ok: true }; });

  const guard: Guard = (roles?: ('editor' | 'admin')[]) => async (req: FastifyRequest, _reply: FastifyReply) => {
    req.auth = await authenticate(ctx, req);
    if (roles && !roles.includes(req.auth.role as 'editor' | 'admin') && req.auth.role !== 'admin') throw new HttpError(403, 'Accès refusé.', 'forbidden');
  };
  await app.register(async (v1) => {
    await authRoutes(v1, ctx, guard);
    await meRoutes(v1, ctx, guard);
    await syncRoutes(v1, ctx, guard);
    await contentRoutes(v1, ctx);
    await feedbackRoutes(v1, ctx, guard);
    await adminRoutes(v1, ctx, guard);
  }, { prefix: '/v1' });
  return app;
}
export type Guard = (roles?: ('editor' | 'admin')[]) => (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
