import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { HttpError, type Ctx, type Guard } from '../app.js';
import { open, verifyPassword } from '../lib/security.js';

export async function meRoutes(app: FastifyInstance, ctx: Ctx, guard: Guard) {
  const { db } = ctx;
  const pre = { preHandler: guard() };
  const load = async (id: string) => (await db.query<{ id: string; identifier: string; kind: string; role: string; age_band: string | null; consents: unknown; created_at: string }>('SELECT id, identifier, kind, role, age_band, consents, created_at FROM users WHERE id = $1', [id]))[0];

  app.get('/me', pre, async (req) => { const u = await load(req.auth!.userId); return { id: u.id, identifier: u.identifier, role: u.role, ageBand: u.age_band, consents: u.consents, createdAt: u.created_at }; });

  app.patch('/me', pre, async (req) => {
    const b = z.object({ consents: z.object({ analytics: z.boolean(), personalize: z.boolean(), sync: z.boolean() }).partial().optional() }).parse(req.body);
    if (b.consents) await db.query("UPDATE users SET consents = consents || $1::jsonb WHERE id = $2", [JSON.stringify(b.consents), req.auth!.userId]);
    // retirer le consentement de sauvegarde supprime la sauvegarde distante
    if (b.consents?.sync === false) await db.query('DELETE FROM sync_blobs WHERE user_id = $1', [req.auth!.userId]);
    return { consents: (await load(req.auth!.userId)).consents };
  });

  app.get('/me/devices', pre, async (req) => {
    const rows = await db.query<{ id: string; device_name: string; last_seen: string; created_at: string }>('SELECT id, device_name, last_seen, created_at FROM sessions WHERE user_id = $1 AND revoked_at IS NULL ORDER BY last_seen DESC', [req.auth!.userId]);
    return rows.map((r) => ({ id: r.id, name: r.device_name, lastSeen: r.last_seen, createdAt: r.created_at, current: r.id === req.auth!.sid }));
  });
  app.delete('/me/devices/:id', pre, async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    await db.query('UPDATE sessions SET revoked_at = now() WHERE id = $1 AND user_id = $2', [id, req.auth!.userId]);
    return { ok: true };
  });

  /** Export complet (RGPD / cahier R-11). */
  app.get('/me/export', pre, async (req) => {
    const u = await load(req.auth!.userId);
    const blob = (await db.query<{ version: number; ciphertext: string; updated_at: string }>('SELECT version, ciphertext, updated_at FROM sync_blobs WHERE user_id = $1', [u.id]))[0];
    const devices = await db.query('SELECT device_name, created_at, last_seen FROM sessions WHERE user_id = $1', [u.id]);
    return { exportedAt: new Date().toISOString(), account: { id: u.id, identifier: u.identifier, ageBand: u.age_band, consents: u.consents, createdAt: u.created_at }, backup: blob ? { version: blob.version, updatedAt: blob.updated_at, data: JSON.parse(open(blob.ciphertext, ctx.config.dataKey)) } : null, devices };
  });

  /** Suppression du compte : effacement immédiat et définitif. */
  app.delete('/me', pre, async (req) => {
    const b = z.object({ password: z.string() }).parse(req.body);
    const row = (await db.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [req.auth!.userId]))[0];
    if (!(await verifyPassword(b.password, row.password_hash))) throw new HttpError(403, 'Mot de passe incorrect.', 'bad_credentials');
    await db.query('DELETE FROM users WHERE id = $1', [req.auth!.userId]);
    await db.query('INSERT INTO audit_log (actor, action, target) VALUES ($1,$2,$3)', ['user', 'account_deleted', 'self']);
    return { ok: true };
  });
}
