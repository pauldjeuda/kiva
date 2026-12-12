import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { rl, type Ctx } from '../lib/core.js';
import { newId } from '../lib/security.js';

export async function feedbackRoutes(app: FastifyInstance, ctx: Ctx) {
  const { db } = ctx;
  /** POST /v1/content/:id/report — signalement anonyme (aucun compte n'est conservé avec le signalement). */
  app.post('/content/:id/report', rl(ctx, 10, '1 minute'), async (req, reply) => {
    const { id } = z.object({ id: z.string().min(1).max(100) }).parse(req.params);
    const b = z.object({ reason: z.string().min(1).max(100), text: z.string().max(1000).default('') }).parse(req.body);
    const critical = /dangereu|danger/i.test(b.reason);
    const rid = newId();
    await db.query('INSERT INTO reports (id, ref, reason, text, critical) VALUES ($1,$2,$3,$4,$5)', [rid, id, b.reason, b.text, critical]);
    return reply.code(201).send({ id: rid });
  });
  app.post('/feedback', async (req, reply) => {
    const b = z.object({ ref: z.string().min(1).max(100), helpful: z.boolean() }).parse(req.body);
    await db.query('INSERT INTO feedback (id, ref, helpful) VALUES ($1,$2,$3)', [newId(), b.ref, b.helpful]);
    return reply.code(201).send({ ok: true });
  });
  /** Mesure d'usage : événements en liste blanche ; propriétés limitées à des champs techniques, jamais de parcours, de contenu ni de santé (ANA-001). */
  const EVENTS = ['app_open', 'onboarding_done', 'sync_ok', 'export', 'search'] as const;
  app.post('/analytics', async (req, reply) => {
    const b = z.object({ events: z.array(z.object({ name: z.enum(EVENTS), props: z.object({ platform: z.enum(['android', 'ios', 'web']).optional(), appVersion: z.string().max(12).optional() }).strict().default({}) })).max(50) }).parse(req.body);
    for (const e of b.events) await db.query('INSERT INTO analytics_events (name, props) VALUES ($1,$2)', [e.name, JSON.stringify(e.props)]);
    return reply.code(202).send({ accepted: b.events.length });
  });
}
