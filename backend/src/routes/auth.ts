import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Ctx } from '../app.js';
import { HttpError, type Guard } from '../app.js';
import { issueSession, rotate } from '../lib/auth.js';
import { hashPassword, identifierKind, newId, normIdentifier, otp, sha256, verifyPassword } from '../lib/security.js';

const ident = z.string().min(5).max(120).transform(normIdentifier).refine((s) => identifierKind(s) !== null, 'Email ou numéro de téléphone invalide.');
const pw = z.string().min(8, 'Au moins 8 caractères.').max(200);
const device = z.string().max(60).default('Appareil');
const DUMMY = 's1$00000000000000000000000000000000$' + '0'.repeat(128);

export async function authRoutes(app: FastifyInstance, ctx: Ctx, guard: Guard) {
  const { db } = ctx;
  const strict = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

  /** Demande de code (inscription ou récupération). Réponse identique que le compte existe ou non. */
  app.post('/auth/request-code', strict, async (req) => {
    const b = z.object({ identifier: ident, purpose: z.enum(['signup', 'recover']) }).parse(req.body);
    const recent = await db.query<{ n: string }>("SELECT count(*)::text AS n FROM otp_codes WHERE identifier = $1 AND created_at > now() - interval '1 hour'", [b.identifier]);
    if (Number(recent[0].n) >= 5) throw new HttpError(429, 'Trop de demandes. Réessayez plus tard.', 'too_many');
    const exists = (await db.query('SELECT 1 FROM users WHERE identifier = $1 AND deleted_at IS NULL', [b.identifier])).length > 0;
    const code = otp();
    await db.query("INSERT INTO otp_codes (id, identifier, purpose, code_hash, expires_at) VALUES ($1,$2,$3,$4, now() + ($5 || ' minutes')::interval)", [newId(), b.identifier, b.purpose, sha256(code + b.identifier), String(ctx.config.otpTtlMin)]);
    if ((b.purpose === 'signup' && !exists) || (b.purpose === 'recover' && exists)) await ctx.mailer.sendCode(b.identifier, identifierKind(b.identifier)!, code, b.purpose);
    return { ok: true, ...(ctx.config.exposeCodes ? { devCode: code } : {}) };
  });

  async function consumeCode(identifier: string, purpose: string, code: string) {
    const rows = await db.query<{ id: string; code_hash: string; attempts: number }>("SELECT id, code_hash, attempts FROM otp_codes WHERE identifier = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 1", [identifier, purpose]);
    const r = rows[0];
    if (!r || r.attempts >= 5) throw new HttpError(400, 'Code invalide ou expiré. Demandez un nouveau code.', 'bad_code');
    if (r.code_hash !== sha256(code + identifier)) { await db.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [r.id]); throw new HttpError(400, 'Code invalide ou expiré. Demandez un nouveau code.', 'bad_code'); }
    await db.query('UPDATE otp_codes SET used_at = now() WHERE id = $1', [r.id]);
  }

  app.post('/auth/signup', strict, async (req, reply) => {
    const b = z.object({ identifier: ident, code: z.string().length(6), password: pw, ageBand: z.enum(['minor', 'adult']).default('adult'), device }).parse(req.body);
    if (b.ageBand === 'minor') throw new HttpError(403, "La création de compte n'est pas proposée aux moins de 18 ans.", 'minor');
    await consumeCode(b.identifier, 'signup', b.code);
    const id = newId();
    try { await db.query('INSERT INTO users (id, identifier, kind, password_hash, age_band) VALUES ($1,$2,$3,$4,$5)', [id, b.identifier, identifierKind(b.identifier), await hashPassword(b.password), b.ageBand]); }
    catch { throw new HttpError(400, 'Code invalide ou expiré. Demandez un nouveau code.', 'bad_code'); }
    const { tokens } = await issueSession(ctx, { id, role: 'user' }, b.device);
    return reply.code(201).send({ user: { id, identifier: b.identifier, role: 'user' }, ...tokens });
  });

  app.post('/auth/login', strict, async (req) => {
    const b = z.object({ identifier: ident, password: z.string().max(200), device }).parse(req.body);
    const u = (await db.query<{ id: string; password_hash: string; role: string; identifier: string }>('SELECT id, password_hash, role, identifier FROM users WHERE identifier = $1 AND deleted_at IS NULL', [b.identifier]))[0];
    const ok = await verifyPassword(b.password, u?.password_hash ?? DUMMY);
    if (!u || !ok) throw new HttpError(401, 'Identifiants incorrects. Vérifiez et réessayez.', 'bad_credentials');
    const { tokens } = await issueSession(ctx, u, b.device);
    return { user: { id: u.id, identifier: u.identifier, role: u.role }, ...tokens };
  });

  app.post('/auth/recover', strict, async (req) => {
    const b = z.object({ identifier: ident, code: z.string().length(6), newPassword: pw }).parse(req.body);
    await consumeCode(b.identifier, 'recover', b.code);
    const u = (await db.query<{ id: string }>('SELECT id FROM users WHERE identifier = $1 AND deleted_at IS NULL', [b.identifier]))[0];
    if (!u) throw new HttpError(400, 'Code invalide ou expiré. Demandez un nouveau code.', 'bad_code');
    await db.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(b.newPassword), u.id]);
    await db.query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [u.id]);
    return { ok: true };
  });

  app.post('/auth/refresh', strict, async (req) => rotate(ctx, z.object({ refreshToken: z.string().min(20) }).parse(req.body).refreshToken));

  app.post('/auth/logout', { preHandler: guard() }, async (req) => { await db.query('UPDATE sessions SET revoked_at = now() WHERE id = $1', [req.auth!.sid]); return { ok: true }; });
}
