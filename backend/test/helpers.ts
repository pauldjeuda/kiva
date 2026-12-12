import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { openDb, Db } from '../src/db.js';
import { ConsoleMailer } from '../src/lib/mailer.js';
import { createStaff, Role } from '../src/lib/staff.js';
import { totpAt } from '../src/lib/security.js';
import type { Ctx } from '../src/lib/core.js';

export interface Env { app: FastifyInstance; db: Db; ctx: Ctx; mailer: ConsoleMailer; call: (m: string, url: string, body?: unknown, token?: string) => Promise<{ status: number; body: any; headers: Record<string, unknown> }>; close: () => Promise<void> }
export async function setup(): Promise<Env> {
  const config = { ...loadConfig({ NODE_ENV: 'test' } as never), env: 'test', exposeCodes: true };
  const db = await openDb({ url: null, dir: null }); const mailer = new ConsoleMailer(); const ctx: Ctx = { config, db, mailer };
  const app = await buildApp(ctx);
  const call: Env['call'] = async (method, url, body, token) => {
    const r = await app.inject({ method: method as 'GET', url, payload: body as object, headers: token ? { authorization: `Bearer ${token}` } : {} });
    let parsed: unknown = null; try { parsed = r.body ? JSON.parse(r.body) : null; } catch { parsed = r.body; }
    return { status: r.statusCode, body: parsed, headers: r.headers };
  };
  return { app, db, ctx, mailer, call, close: async () => { await app.close(); await db.close(); } };
}
export async function register(env: Env, identifier: string, password = 'une phrase solide 42', extra: object = {}) {
  const rc = await env.call('POST', '/v1/auth/otp/request', { identifier, purpose: 'register' });
  return env.call('POST', '/v1/auth/register', { identifier, code: rc.body.devCode, password, noticeAccepted: true, device: { label: 'Test', platform: 'android' }, ...extra });
}
export async function enableSync(env: Env, token: string, notes = false) {
  const c = [{ type: 'CS-03', choice: true }, ...(notes ? [{ type: 'CS-04', choice: true }] : [])];
  return env.call('PUT', '/v1/me/consents', { consents: c }, token);
}
export async function staffToken(env: Env, email: string, roles: Role[], password = 'equipe-phrase-solide-1') {
  await createStaff(env.ctx, email, password, roles);
  const first = await env.call('POST', '/admin/v1/auth/login', { email, password });
  const secret = first.body.secret as string;
  const r = await env.call('POST', '/admin/v1/auth/login', { email, password, totp: totpAt(secret) });
  return { token: r.body.accessToken as string, secret, id: (await env.db.query<{ id: string }>('SELECT id FROM staff WHERE email = $1', [email]))[0].id };
}
