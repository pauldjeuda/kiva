import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  tx<R>(fn: (q: Db['query']) => Promise<R>): Promise<R>;
  close(): Promise<void>;
}

export async function openDb(opts: { url: string | null; dir: string | null }): Promise<Db> {
  let db: Db;
  if (opts.url) {
    const pool = new pg.Pool({ connectionString: opts.url, max: 10 });
    db = {
      query: async (sql, params) => (await pool.query(sql, params as unknown[])).rows,
      tx: async (fn) => { const c = await pool.connect(); try { await c.query('BEGIN'); const r = await fn(async (s, p) => (await c.query(s, p as unknown[])).rows as never); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); } },
      close: () => pool.end(),
    };
  } else {
    const lite = new PGlite(opts.dir ?? undefined);
    await lite.waitReady;
    db = {
      query: async (sql, params) => (await lite.query(sql, params as unknown[])).rows as never,
      tx: (fn) => lite.transaction(async (t) => fn(async (s, p) => (await t.query(s, p as unknown[])).rows as never)),
      close: () => lite.close(),
    };
  }
  await migrate(db);
  return db;
}

const MIGRATIONS: string[] = [
`CREATE TABLE users (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('email','phone')),
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','editor','admin')),
  age_band TEXT CHECK (age_band IN ('minor','adult')),
  consents JSONB NOT NULL DEFAULT '{"analytics":false,"personalize":true,"sync":false}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE TABLE otp_codes (
  id TEXT PRIMARY KEY, identifier TEXT NOT NULL, purpose TEXT NOT NULL, code_hash TEXT NOT NULL,
  attempts INT NOT NULL DEFAULT 0, expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX otp_identifier_idx ON otp_codes (identifier, created_at DESC);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, device_name TEXT NOT NULL,
  refresh_hash TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL, revoked_at TIMESTAMPTZ
);
CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE TABLE sync_blobs (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, version INT NOT NULL, ciphertext TEXT NOT NULL,
  device_id TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE articles (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, cat TEXT NOT NULL, category TEXT NOT NULL, minutes INT NOT NULL DEFAULT 3,
  body JSONB NOT NULL, parcours TEXT[] NOT NULL DEFAULT '{}', sensitive BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','published','archived')),
  reviewer TEXT, reviewed_at TIMESTAMPTZ, sources TEXT, version INT NOT NULL DEFAULT 1, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE resources (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, zone TEXT NOT NULL, hours TEXT NOT NULL,
  verified_at DATE, active BOOLEAN NOT NULL DEFAULT true, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE alert_signs (
  id TEXT PRIMARY KEY, ctx TEXT NOT NULL, level TEXT NOT NULL CHECK (level IN ('urgence','rapide','prochain')), text TEXT NOT NULL,
  action TEXT NOT NULL, reviewed_at TIMESTAMPTZ, active BOOLEAN NOT NULL DEFAULT true, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE content_reports (
  id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, ref TEXT NOT NULL, reason TEXT NOT NULL, text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','rejected')), resolution TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), resolved_at TIMESTAMPTZ
);
CREATE TABLE feedback (id TEXT PRIMARY KEY, ref TEXT NOT NULL, helpful BOOLEAN NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE analytics_events (id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, props JSONB NOT NULL DEFAULT '{}', day DATE NOT NULL DEFAULT CURRENT_DATE);
CREATE TABLE audit_log (id BIGSERIAL PRIMARY KEY, actor TEXT, action TEXT NOT NULL, target TEXT, at TIMESTAMPTZ NOT NULL DEFAULT now());
`,
];
async function migrate(db: Db) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (version INT PRIMARY KEY)');
  const done = new Set((await db.query<{ version: number }>('SELECT version FROM schema_migrations')).map((r) => r.version));
  for (let i = 0; i < MIGRATIONS.length; i++) {
    if (done.has(i + 1)) continue;
    await db.tx(async (q) => { for (const stmt of MIGRATIONS[i].split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) await q(stmt); await q('INSERT INTO schema_migrations (version) VALUES ($1)', [i + 1]); });
  }
}
