import { Config } from '../config.js';
import { Db, Q } from '../db.js';
import { Mailer } from './mailer.js';
import { hmac, newKey, open, seal, sha256 } from './security.js';

export interface Ctx { config: Config; db: Db; mailer: Mailer }
export class HttpError extends Error { constructor(public status: number, message: string, public code = 'error') { super(message); } }

export const loginHash = (ctx: Ctx, identifier: string) => hmac(ctx.config.pepper, identifier);
export const sealLogin = (ctx: Ctx, identifier: string) => seal(identifier, ctx.config.kek, 'login');
export const openLogin = (ctx: Ctx, enc: string) => open(enc, ctx.config.kek, 'login').toString('utf8');

/** Journal d'audit chaîné et sans donnée de santé (ADM-008) : chaque ligne contient l'empreinte de la précédente. */
export async function audit(db: Db | Q, actor: string | null, action: string, target: string | null = null) {
  const run = async (q: Q) => {
    await q('SELECT pg_advisory_xact_lock(7001)');
    const last = (await q<{ hash: string }>('SELECT hash FROM audit_log ORDER BY seq DESC LIMIT 1'))[0];
    const prev = last?.hash ?? 'genesis'; const at = new Date().toISOString();
    await q('INSERT INTO audit_log (actor, action, target, at, prev_hash, hash) VALUES ($1,$2,$3,$4,$5,$6)', [actor, action, target, at, prev, sha256([prev, actor, action, target, at].join('|'))]);
  };
  if (typeof db === 'function') return run(db);
  return db.tx(run);
}
export async function verifyAuditChain(db: Db) {
  const rows = await db.query<{ seq: string; actor: string | null; action: string; target: string | null; at: Date; prev_hash: string; hash: string }>('SELECT seq, actor, action, target, at, prev_hash, hash FROM audit_log ORDER BY seq');
  let prev = rows[0]?.prev_hash ?? 'genesis';
  for (const r of rows) { const at = r.at.toISOString(); if (r.prev_hash !== prev || r.hash !== sha256([prev, r.actor, r.action, r.target, at].join('|'))) return { ok: false as const, brokenAt: Number(r.seq) }; prev = r.hash; }
  return { ok: true as const, entries: rows.length };
}

/** Clé de données par utilisatrice, enveloppée par la clé maîtresse. Détruire la ligne = effacement cryptographique (SEC-041). */
export async function createUserKey(ctx: Ctx, q: Q, accountId: string) { const dek = newKey(); await q('INSERT INTO user_keys (account_id, wrapped_dek) VALUES ($1,$2)', [accountId, seal(dek, ctx.config.kek, accountId)]); return dek; }
export async function getUserKey(ctx: Ctx, accountId: string): Promise<Buffer | null> {
  const r = (await ctx.db.query<{ wrapped_dek: string }>('SELECT wrapped_dek FROM user_keys WHERE account_id = $1', [accountId]))[0];
  return r ? open(r.wrapped_dek, ctx.config.kek, accountId) : null;
}

export const CONSENT_TYPES = ['CS-01', 'CS-02', 'CS-03', 'CS-04', 'CS-05', 'CS-06', 'CS-07', 'CS-08'] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];
/** Dernier choix par type de consentement (null = jamais demandé). */
export async function currentConsents(db: Db | Q, accountId: string) {
  const q: Q = typeof db === 'function' ? db : db.query;
  const rows = await q<{ type: ConsentType; notice_version: string; choice: boolean; granted_at: Date; withdrawn_at: Date | null }>('SELECT DISTINCT ON (type) type, notice_version, choice, granted_at, withdrawn_at FROM consents WHERE account_id = $1 ORDER BY type, granted_at DESC, id DESC', [accountId]);
  const m = new Map(rows.map((r) => [r.type, r]));
  return m;
}
export async function hasConsent(ctx: Ctx, accountId: string, type: ConsentType) { const c = (await currentConsents(ctx.db, accountId)).get(type); return !!c && c.choice && !c.withdrawn_at; }

/** Limitation de débit par route (désactivée en test). */
export const rl = (ctx: Ctx, max: number, timeWindow: string) => ({ config: { rateLimit: ctx.config.env === 'test' ? false as const : { max, timeWindow } } });
