import { SignJWT, jwtVerify } from 'jose';
import { FastifyRequest } from 'fastify';
import { Ctx, HttpError } from './core.js';
import { newId, newToken, sha256 } from './security.js';

const key = (c: Ctx) => new TextEncoder().encode(c.config.jwtSecret);
export interface UserAuth { accountId: string; pseudoId: string; sid: string; deviceId: string }
export interface StaffAuth { staffId: string; sid: string; roles: string[] }
declare module 'fastify' { interface FastifyRequest { user?: UserAuth; staff?: StaffAuth } }

async function mint(ctx: Ctx, claims: Record<string, unknown>, sub: string, aud: 'user' | 'staff', ttl: number) {
  return new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).setSubject(sub).setAudience(aud).setIssuedAt().setExpirationTime(`${ttl}s`).sign(key(ctx));
}

/** Ouvre une session (une par appareil) et émet un jeton d'accès + un jeton de renouvellement rotatif. */
export async function openSession(ctx: Ctx, account: { id: string }, device: { label: string; platform: string; appVersion?: string }, deviceId?: string) {
  const dev = deviceId ?? newId();
  const known = deviceId ? (await ctx.db.query('SELECT 1 FROM devices WHERE id = $1 AND account_id = $2', [deviceId, account.id])).length : 0;
  if (!known) await ctx.db.query('INSERT INTO devices (id, account_id, label, platform, app_version) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [dev, account.id, device.label.slice(0, 60) || 'Appareil', device.platform.slice(0, 20), device.appVersion ?? null]);
  const sid = newId(); const refresh = newToken();
  await ctx.db.query("INSERT INTO sessions (id, device_id, account_id, family_id, expires_at) VALUES ($1,$2,$3,$4, now() + ($5 || ' days')::interval)", [sid, dev, account.id, newId(), String(ctx.config.refreshTtlDays)]);
  await ctx.db.query('INSERT INTO refresh_tokens (hash, session_id) VALUES ($1,$2)', [sha256(refresh), sid]);
  await ctx.db.query('UPDATE accounts SET last_active = CURRENT_DATE, inactivity_notice_at = NULL WHERE id = $1', [account.id]);
  return { deviceId: dev, ...(await tokens(ctx, account.id, sid, refresh)) };
}
async function tokens(ctx: Ctx, accountId: string, sid: string, refresh: string) {
  return { accessToken: await mint(ctx, { sid }, accountId, 'user', ctx.config.accessTtlSec), refreshToken: refresh, expiresIn: ctx.config.accessTtlSec };
}
/** Rotation. La réutilisation d'un jeton déjà utilisé révoque toute la famille de session (SEC-003). */
export async function rotate(ctx: Ctx, refresh: string) {
  const row = (await ctx.db.query<{ used_at: string | null; session_id: string; account_id: string; revoked_at: string | null; expires_at: string; last_seen: string; status: string }>(
    'SELECT r.used_at, r.session_id, s.account_id, s.revoked_at, s.expires_at, s.last_seen, a.status FROM refresh_tokens r JOIN sessions s ON s.id = r.session_id JOIN accounts a ON a.id = s.account_id WHERE r.hash = $1', [sha256(refresh)]))[0];
  const expired = new HttpError(401, 'Session expirée.', 'session_expired');
  if (!row || row.revoked_at || row.status !== 'active') throw expired;
  if (row.used_at) { await ctx.db.query('UPDATE sessions SET revoked_at = now() WHERE id = $1', [row.session_id]); throw expired; }
  const idleMs = Date.now() - new Date(row.last_seen).getTime();
  if (new Date(row.expires_at) < new Date() || idleMs > ctx.config.sessionInactiveDays * 86400000) throw expired;
  const next = newToken();
  await ctx.db.query('UPDATE refresh_tokens SET used_at = now() WHERE hash = $1', [sha256(refresh)]);
  await ctx.db.query('INSERT INTO refresh_tokens (hash, session_id) VALUES ($1,$2)', [sha256(next), row.session_id]);
  await ctx.db.query('UPDATE sessions SET last_seen = now() WHERE id = $1', [row.session_id]);
  return tokens(ctx, row.account_id, row.session_id, next);
}
export async function authenticateUser(ctx: Ctx, req: FastifyRequest, opts: { allowPendingDeletion?: boolean } = {}): Promise<UserAuth> {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) throw new HttpError(401, 'Connexion requise.', 'unauthorized');
  try {
    const { payload } = await jwtVerify(h.slice(7), key(ctx), { algorithms: ['HS256'], audience: 'user' });
    const r = (await ctx.db.query<{ pseudo_id: string; device_id: string; status: string }>('SELECT a.pseudo_id, s.device_id, a.status FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.id = $1 AND s.revoked_at IS NULL', [String(payload.sid)]))[0];
    if (!r || r.status === 'deleted' || r.status === 'suspended' || (r.status === 'deletion_requested' && !opts.allowPendingDeletion)) throw new Error('refus');
    return { accountId: String(payload.sub), pseudoId: r.pseudo_id, sid: String(payload.sid), deviceId: r.device_id };
  } catch { throw new HttpError(401, 'Session expirée.', 'session_expired'); }
}
export async function openStaffSession(ctx: Ctx, staffId: string, roles: string[]) {
  const sid = newId();
  await ctx.db.query("INSERT INTO staff_sessions (id, staff_id, expires_at) VALUES ($1,$2, now() + ($3 || ' seconds')::interval)", [sid, staffId, String(ctx.config.staffTtlSec)]);
  return { accessToken: await mint(ctx, { sid, roles }, staffId, 'staff', ctx.config.staffTtlSec), expiresIn: ctx.config.staffTtlSec };
}
export async function authenticateStaff(ctx: Ctx, req: FastifyRequest): Promise<StaffAuth> {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) throw new HttpError(401, 'Connexion requise.', 'unauthorized');
  try {
    const { payload } = await jwtVerify(h.slice(7), key(ctx), { algorithms: ['HS256'], audience: 'staff' });
    // les rôles sont relus en base à chaque requête : une révocation prend effet immédiatement (ADM-002)
    const r = (await ctx.db.query<{ roles: string[]; status: string }>('SELECT st.roles, st.status FROM staff_sessions s JOIN staff st ON st.id = s.staff_id WHERE s.id = $1 AND s.revoked_at IS NULL AND s.expires_at > now()', [String(payload.sid)]))[0];
    if (!r || r.status !== 'active') throw new Error('refus');
    return { staffId: String(payload.sub), sid: String(payload.sid), roles: r.roles };
  } catch { throw new HttpError(401, 'Session expirée.', 'session_expired'); }
}
