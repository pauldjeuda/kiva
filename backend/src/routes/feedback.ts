import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { type Ctx, type Guard } from '../app.js';
import { authenticate } from '../lib/auth.js';
import { newId } from '../lib/security.js';

export async function feedbackRoutes(app: FastifyInstance, ctx: Ctx, _guard: Guard) {
  const { db } = ctx;
  const soft = async (req: Parameters<typeof authenticate>[1]) => { try { return (await authenticate(ctx, req)).userId; } catch { return null; } };

  /** B-10 — Signalement d'un contenu (file d'attente éditoriale). Compte facultatif. */
  app.post('/reports', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const b = z.object({ ref: z.string().min(1).max(100), reason: z.string().min(1).max(100), text: z.string().max(1000).default('') }).parse(req.body);
    const id = newId();
    await db.query('INSERT INTO content_reports (id, user_id, ref, reason, text) VALUES ($1,$2,$3,$4,$5)', [id, await soft(req), b.ref, b.reason, b.text]);
    return reply.code(201).send({ id });
  });

  /** « Cet article vous a-t-il aidée ? » — anonyme. */
  app.post('/feedback', async (req, reply) => {
    const b = z.object({ ref: z.string().min(1).max(100), helpful: z.boolean() }).parse(req.body);
    await db.query('INSERT INTO feedback (id, ref, helpful) VALUES ($1,$2,$3)', [newId(), b.ref, b.helpful]);
    return reply.code(201).send({ ok: true });
  });

  /** Mesures d'usage anonymes : jamais de donnée de santé ni d'identifiant ; noms d'événements en liste blanche. */
  const EVENTS = ['app_open', 'onboarding_done', 'article_view', 'search', 'alert_open', 'export', 'parcours_switch'] as const;
  app.post('/analytics', async (req, reply) => {
    const b = z.object({ events: z.array(z.object({ name: z.enum(EVENTS), props: z.record(z.string().max(40), z.string().max(40)).default({}) })).max(50) }).parse(req.body);
    for (const e of b.events) await db.query('INSERT INTO analytics_events (name, props) VALUES ($1,$2)', [e.name, JSON.stringify(e.props)]);
    return reply.code(202).send({ accepted: b.events.length });
  });
}
