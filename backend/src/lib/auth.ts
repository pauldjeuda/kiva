import { SignJWT, jwtVerify } from 'jose';
import { FastifyRequest } from 'fastify';
import type { Ctx } from '../app.js';
import { HttpError } from '../app.js';
import { newId, newToken, sha256 } from './security.js';

const key = (c: Ctx) => new TextEncoder().encode(c.config.jwtSecret);

export async function issueSession(ctx: Ctx, user: { id: string; role: string }, deviceName: string) {
  const sid = newId(); const refresh = newToken();
  await ctx.db.query('INSERT INTO sessions (id, user_id, device_name, refresh_hash, expires_at) VALUES ($1,$2,$3,$4, now() + ($5 || \' days\')::interval)', [sid, user.id, deviceName.slice(0, 60) || 'Appareil', sha256(refresh), String(ctx.config.refreshTtlDays)]);
  return { sid, tokens: await tokens(ctx, user, sid, refresh) };
}
async function tokens(ctx: Ctx, user: { id: string; role: string }, sid: string, refresh: string) {
  const access = await new SignJWT({ sid, role: user.role }).setProtectedHeader({ alg: 'HS256' }).setSubject(user.id).setIssuedAt().setExpirationTime(`${ctx.config.accessTtlSec}s`).sign(key(ctx));
  return { accessToken: access, refreshToken: refresh, expiresIn: ctx.config.accessTtlSec };
}
/** Rotation du jeton de rafraîchissement ; la réutilisation d'un ancien jeton révoque la session. */
export async function rotate(ctx: Ctx, refresh: string) {
  const rows = await ctx.db.query<{ id: string; user_id: string; revoked_at: string | null; expires_at: string; role: string; deleted_at: string | null }>(
    'SELECT s.id, s.user_id, s.revoked_at, s.expires_at, u.role, u.deleted_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.refresh_hash = $1', [sha256(refresh)]);
  const s = rows[0];
  if (!s || s.deleted_at || new Date(s.expires_at) < new Date()) throw new HttpError(401, 'Session expirée.', 'session_expired');
  if (s.revoked_at) throw new HttpError(401, 'Session expirée.', 'session_expired');
  const next = newToken();
  await ctx.db.query('UPDATE sessions SET refresh_hash = $1, last_seen = now() WHERE id = $2', [sha256(next), s.id]);
  return tokens(ctx, { id: s.user_id, role: s.role }, s.id, next);
}
export async function authenticate(ctx: Ctx, req: FastifyRequest) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) throw new HttpError(401, 'Connexion requise.', 'unauthorized');
  try {
    const { payload } = await jwtVerify(h.slice(7), key(ctx), { algorithms: ['HS256'] });
    const sid = String(payload.sid); const userId = String(payload.sub);
    const rows = await ctx.db.query<{ role: string }>('SELECT u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1 AND s.revoked_at IS NULL AND u.deleted_at IS NULL', [sid]);
    if (!rows[0]) throw new Error('revoked');
    return { userId, sid, role: rows[0].role as 'user' | 'editor' | 'admin' };
  } catch { throw new HttpError(401, 'Session expirée.', 'session_expired'); }
}
