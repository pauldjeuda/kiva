import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { rl, audit, createUserKey, HttpError, loginHash, sealLogin, type Ctx } from '../lib/core.js';
import { authenticateUser, openSession, rotate } from '../lib/auth.js';
import { DUMMY_HASH, hashPassword, identifierKind, newId, normIdentifier, otp, passwordProblem, sha256, verifyPassword } from '../lib/security.js';

const ident = z.string().min(5).max(120).transform(normIdentifier).refine((s) => identifierKind(s) !== null, 'Email ou numéro de téléphone invalide.');
const device = z.object({ label: z.string().max(60).default('Appareil'), platform: z.enum(['android', 'ios', 'web', 'autre']).default('autre'), appVersion: z.string().max(20).optional() }).default({ label: 'Appareil', platform: 'autre' });
const UNIFORM_BAD = 'Code invalide ou expiré. Demandez un nouveau code.';

export async function authRoutes(app: FastifyInstance, ctx: Ctx) {
  const { db } = ctx;
  const strict = rl(ctx, 10, '1 minute');

  /** POST /v1/auth/otp/request — réponse identique que le compte existe ou non (API-004). Code neutre (SEC-006). */
  app.post('/auth/otp/request', strict, async (req) => {
    const b = z.object({ identifier: ident, purpose: z.enum(['register', 'login', 'recover']) }).parse(req.body);
    const lh = loginHash(ctx, b.identifier);
    const recent = await db.query<{ n: string }>("SELECT count(*)::text AS n FROM otp_codes WHERE login_hash = $1 AND created_at > now() - interval '1 hour'", [lh]);
    if (Number(recent[0].n) >= 5) throw new HttpError(429, 'Trop de demandes. Réessayez plus tard.', 'too_many');
    const exists = (await db.query("SELECT 1 FROM accounts WHERE login_hash = $1 AND status IN ('active','deletion_requested')", [lh])).length > 0;
    const code = otp();
    await db.query("INSERT INTO otp_codes (id, login_hash, purpose, code_hash, expires_at) VALUES ($1,$2,$3,$4, now() + ($5 || ' minutes')::interval)", [newId(), lh, b.purpose, sha256(code + lh), String(ctx.config.otpTtlMin)]);
    if ((b.purpose === 'register' && !exists) || (b.purpose !== 'register' && exists)) await ctx.mailer.sendCode(b.identifier, identifierKind(b.identifier)!, code, b.purpose);
    return { ok: true, ...(ctx.config.exposeCodes ? { devCode: code } : {}) };
  });

  async function consumeCode(lh: string, purpose: string, code: string) {
    const r = (await db.query<{ id: string; code_hash: string; attempts: number }>('SELECT id, code_hash, attempts FROM otp_codes WHERE login_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now() ORDER BY created_at DESC LIMIT 1', [lh, purpose]))[0];
    if (!r || r.attempts >= ctx.config.otpMaxAttempts) throw new HttpError(400, UNIFORM_BAD, 'bad_code');
    if (r.code_hash !== sha256(code + lh)) { await db.query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [r.id]); throw new HttpError(400, UNIFORM_BAD, 'bad_code'); }
    await db.query('UPDATE otp_codes SET used_at = now() WHERE id = $1', [r.id]);
  }
  const accountView = (a: { id: string; status: string; deletion_at: string | null }, kind?: string) => ({ id: a.id, status: a.status, deletionAt: a.deletion_at, ...(kind ? { kind } : {}) });

  /** POST /v1/auth/register */
  app.post('/auth/register', strict, async (req, reply) => {
    const b = z.object({ identifier: ident, code: z.string().length(6), password: z.string().max(200).optional(), ageBand: z.enum(['minor', 'adult']).default('adult'), noticeAccepted: z.literal(true, { message: "Les conditions d'utilisation doivent être acceptées." }), device }).parse(req.body);
    if (b.ageBand === 'minor') throw new HttpError(403, "La création de compte n'est pas proposée aux moins de 18 ans.", 'minor');
    const kind = identifierKind(b.identifier)!;
    if (kind === 'email') { if (!b.password) throw new HttpError(400, 'Un mot de passe est requis.', 'validation'); const p = passwordProblem(b.password, b.identifier); if (p) throw new HttpError(400, p, 'weak_password'); }
    const lh = loginHash(ctx, b.identifier);
    await consumeCode(lh, 'register', b.code);
    const id = newId();
    const pwd = await hashPassword(b.password ?? newId() + newId()); // téléphone : connexion par code, mot de passe facultatif
    try {
      await db.tx(async (q) => {
        await q('INSERT INTO accounts (id, pseudo_id, login_enc, login_hash, kind, pwd_hash, age_band) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id, newId(), sealLogin(ctx, b.identifier), lh, kind, pwd, b.ageBand]);
        await createUserKey(ctx, q, id);
        await q("INSERT INTO consents (id, account_id, type, notice_version, choice) VALUES ($1,$2,'CS-01',$3,true)", [newId(), id, ctx.config.noticeVersion]);
      });
    } catch { throw new HttpError(400, UNIFORM_BAD, 'bad_code'); }
    const s = await openSession(ctx, { id }, b.device);
    return reply.code(201).send({ account: accountView({ id, status: 'active', deletion_at: null }, kind), ...s });
  });

  /** POST /v1/auth/login — e-mail + mot de passe. */
  app.post('/auth/login', strict, async (req) => {
    const b = z.object({ identifier: ident, password: z.string().max(200), device, deviceId: z.string().optional() }).parse(req.body);
    const a = (await db.query<{ id: string; pwd_hash: string; status: string; deletion_at: string | null; kind: string }>('SELECT id, pwd_hash, status, deletion_at, kind FROM accounts WHERE login_hash = $1', [loginHash(ctx, b.identifier)]))[0];
    const ok = await verifyPassword(b.password, a?.pwd_hash ?? DUMMY_HASH);
    if (!a || !ok || a.status === 'deleted' || a.status === 'suspended') throw new HttpError(401, 'Identifiants incorrects. Vérifiez et réessayez.', 'bad_credentials');
    const s = await openSession(ctx, a, b.device, b.deviceId);
    return { account: accountView(a, a.kind), ...s };
  });

  /** POST /v1/auth/otp/verify — connexion par code (téléphone). */
  app.post('/auth/otp/verify', strict, async (req) => {
    const b = z.object({ identifier: ident, code: z.string().length(6), device, deviceId: z.string().optional() }).parse(req.body);
    const lh = loginHash(ctx, b.identifier);
    await consumeCode(lh, 'login', b.code);
    const a = (await db.query<{ id: string; status: string; deletion_at: string | null; kind: string }>('SELECT id, status, deletion_at, kind FROM accounts WHERE login_hash = $1', [lh]))[0];
    if (!a || a.status === 'deleted' || a.status === 'suspended') throw new HttpError(400, UNIFORM_BAD, 'bad_code');
    return { account: accountView(a, a.kind), ...(await openSession(ctx, a, b.device, b.deviceId)) };
  });

  /** POST /v1/auth/recover — nouveau mot de passe ; toutes les sessions sont révoquées ; message de service neutre. */
  app.post('/auth/recover', strict, async (req) => {
    const b = z.object({ identifier: ident, code: z.string().length(6), newPassword: z.string().max(200) }).parse(req.body);
    const p = passwordProblem(b.newPassword, b.identifier); if (p) throw new HttpError(400, p, 'weak_password');
    const lh = loginHash(ctx, b.identifier);
    await consumeCode(lh, 'recover', b.code);
    const a = (await db.query<{ id: string }>("SELECT id FROM accounts WHERE login_hash = $1 AND status IN ('active','deletion_requested')", [lh]))[0];
    if (!a) throw new HttpError(400, UNIFORM_BAD, 'bad_code');
    await db.query('UPDATE accounts SET pwd_hash = $1 WHERE id = $2', [await hashPassword(b.newPassword), a.id]);
    await db.query('UPDATE sessions SET revoked_at = now() WHERE account_id = $1 AND revoked_at IS NULL', [a.id]);
    await ctx.mailer.sendNotice(b.identifier, identifierKind(b.identifier)!, 'KIVA : votre mot de passe a été modifié. Si ce n\'est pas vous, utilisez « Mot de passe oublié ».');
    return { ok: true };
  });

  app.post('/auth/refresh', strict, async (req) => rotate(ctx, z.object({ refreshToken: z.string().min(20) }).parse(req.body).refreshToken));
  app.post('/auth/logout', async (req) => { const u = await authenticateUser(ctx, req); await db.query('UPDATE sessions SET revoked_at = now() WHERE id = $1', [u.sid]); return { ok: true }; });
  void audit;
}
