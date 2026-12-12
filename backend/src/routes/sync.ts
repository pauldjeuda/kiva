import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { HttpError, type Ctx, type Guard } from '../app.js';
import { open, seal } from '../lib/security.js';

/**
 * Sauvegarde/synchronisation d'un document unique par compte, avec contrôle de version optimiste :
 * un conflit renvoie 409 (écran E-19) ; l'utilisatrice choisit « garder ce téléphone » (force) ou « utiliser le compte » (GET).
 * Le contenu est chiffré au repos (AES-256-GCM) avec DATA_ENCRYPTION_KEY.
 */
export async function syncRoutes(app: FastifyInstance, ctx: Ctx, guard: Guard) {
  const { db } = ctx;
  const pre = { preHandler: guard() };
  const requireConsent = async (userId: string) => {
    const u = (await db.query<{ consents: { sync?: boolean } }>('SELECT consents FROM users WHERE id = $1', [userId]))[0];
    if (!u.consents.sync) throw new HttpError(403, 'La sauvegarde chiffrée est désactivée dans vos consentements.', 'sync_disabled');
  };

  app.get('/sync', pre, async (req) => {
    await requireConsent(req.auth!.userId);
    const r = (await db.query<{ version: number; ciphertext: string; updated_at: string }>('SELECT version, ciphertext, updated_at FROM sync_blobs WHERE user_id = $1', [req.auth!.userId]))[0];
    if (!r) return { version: 0, blob: null, updatedAt: null };
    return { version: r.version, blob: open(r.ciphertext, ctx.config.dataKey), updatedAt: r.updated_at };
  });

  app.put('/sync', pre, async (req, reply) => {
    await requireConsent(req.auth!.userId);
    const b = z.object({ baseVersion: z.number().int().min(0), blob: z.string().min(2).max(4_000_000), force: z.boolean().default(false) }).parse(req.body);
    try { JSON.parse(b.blob); } catch { throw new HttpError(400, 'Le contenu à sauvegarder doit être du JSON.', 'bad_blob'); }
    const sealed = seal(b.blob, ctx.config.dataKey);
    const res = await db.tx(async (q) => {
      const cur = (await q('SELECT version, updated_at FROM sync_blobs WHERE user_id = $1 FOR UPDATE', [req.auth!.userId]) as { version: number; updated_at: string }[])[0];
      if (!cur) { await q('INSERT INTO sync_blobs (user_id, version, ciphertext, device_id) VALUES ($1,1,$2,$3)', [req.auth!.userId, sealed, req.auth!.sid]); return { ok: true as const, version: 1 }; }
      if (cur.version !== b.baseVersion && !b.force) return { ok: false as const, serverVersion: cur.version, updatedAt: cur.updated_at };
      await q('UPDATE sync_blobs SET version = $1, ciphertext = $2, device_id = $3, updated_at = now() WHERE user_id = $4', [cur.version + 1, sealed, req.auth!.sid, req.auth!.userId]);
      return { ok: true as const, version: cur.version + 1 };
    });
    if (!res.ok) return reply.code(409).send({ error: 'conflict', message: 'Les données du compte ont changé depuis votre dernière synchronisation.', serverVersion: res.serverVersion, updatedAt: res.updatedAt });
    return { version: res.version };
  });

  app.delete('/sync', pre, async (req) => { await db.query('DELETE FROM sync_blobs WHERE user_id = $1', [req.auth!.userId]); return { ok: true }; });
}
