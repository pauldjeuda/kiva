import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';

export type Q = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export interface Db {
  query: Q;
  tx<R>(fn: (q: Q) => Promise<R>): Promise<R>;
  /** Exécute `fn` sous le rôle restreint `kiva_app` : les règles de sécurité par ligne (RLS) isolent les données de santé du pseudonyme (API-003). */
  asUser<R>(pseudoId: string, fn: (q: Q) => Promise<R>): Promise<R>;
  close(): Promise<void>;
}

export async function openDb(opts: { url: string | null; dir: string | null }): Promise<Db> {
  let base: Pick<Db, 'query' | 'tx' | 'close'>;
  if (opts.url) {
    const pool = new pg.Pool({ connectionString: opts.url, max: 10 });
    base = {
      query: (async (sql: string, params?: unknown[]) => (await pool.query(sql, params as unknown[])).rows) as Q,
      tx: async (fn) => { const c = await pool.connect(); try { await c.query('BEGIN'); const r = await fn((async (s: string, p?: unknown[]) => (await c.query(s, p as unknown[])).rows) as Q); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); } },
      close: () => pool.end(),
    };
  } else {
    const lite = new PGlite(opts.dir ?? undefined); await lite.waitReady;
    base = {
      query: (async (sql: string, params?: unknown[]) => (await lite.query(sql, params as unknown[])).rows) as Q,
      tx: (fn) => lite.transaction(async (t) => fn((async (s: string, p?: unknown[]) => (await t.query(s, p as unknown[])).rows) as Q)),
      close: () => lite.close(),
    };
  }
  const db: Db = { ...base, asUser: (pseudo, fn) => base.tx(async (q) => { await q('SET LOCAL ROLE kiva_app'); await q("SELECT set_config('app.pseudo_id', $1, true)", [pseudo]); return fn(q); }) };
  await migrate(db);
  return db;
}

const M1: string[] = [
`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kiva_app') THEN CREATE ROLE kiva_app NOLOGIN; END IF; END $$`,
`DO $$ BEGIN EXECUTE format('GRANT kiva_app TO %I', current_user); EXCEPTION WHEN OTHERS THEN NULL; END $$`,
// ───────── Ensemble IDENTITÉ
`CREATE TABLE accounts (
  id TEXT PRIMARY KEY, pseudo_id TEXT NOT NULL UNIQUE, login_enc TEXT NOT NULL, login_hash TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('email','phone')), pwd_hash TEXT NOT NULL, lang TEXT NOT NULL DEFAULT 'fr', age_band TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deletion_requested','deleted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_active DATE NOT NULL DEFAULT CURRENT_DATE, deletion_at TIMESTAMPTZ, inactivity_notice_at TIMESTAMPTZ)`,
`CREATE TABLE devices (id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, label TEXT NOT NULL, platform TEXT NOT NULL DEFAULT 'autre', app_version TEXT, last_active DATE NOT NULL DEFAULT CURRENT_DATE)`,
`CREATE TABLE sessions (id TEXT PRIMARY KEY, device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, family_id TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_seen TIMESTAMPTZ NOT NULL DEFAULT now(), expires_at TIMESTAMPTZ NOT NULL, revoked_at TIMESTAMPTZ)`,
`CREATE TABLE refresh_tokens (hash TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE, used_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE user_keys (account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, wrapped_dek TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE consents (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, type TEXT NOT NULL CHECK (type ~ '^CS-0[1-8]$'), notice_version TEXT NOT NULL, choice BOOLEAN NOT NULL, granted_at TIMESTAMPTZ NOT NULL DEFAULT now(), withdrawn_at TIMESTAMPTZ, channel TEXT NOT NULL DEFAULT 'app')`,
`CREATE INDEX consents_idx ON consents (account_id, type, granted_at DESC)`,
`CREATE TABLE rights_requests (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('export','suppression','rectification','opposition')), status TEXT NOT NULL DEFAULT 'open', requested_at TIMESTAMPTZ NOT NULL DEFAULT now(), due_at TIMESTAMPTZ NOT NULL, closed_at TIMESTAMPTZ)`,
`CREATE TABLE otp_codes (id TEXT PRIMARY KEY, login_hash TEXT NOT NULL, purpose TEXT NOT NULL, code_hash TEXT NOT NULL, attempts INT NOT NULL DEFAULT 0, expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE INDEX otp_idx ON otp_codes (login_hash, created_at DESC)`,
// ───────── Ensemble SANTÉ (pseudonyme uniquement, RLS)
`CREATE SEQUENCE sync_seq`,
`CREATE TABLE sync_entities (pseudo_id TEXT NOT NULL, etype TEXT NOT NULL, eid TEXT NOT NULL, version INT NOT NULL, seq BIGINT NOT NULL, deleted_at TIMESTAMPTZ, data_enc TEXT, device_id TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (pseudo_id, etype, eid))`,
`CREATE INDEX sync_entities_seq ON sync_entities (pseudo_id, seq)`,
`CREATE TABLE sync_ops (pseudo_id TEXT NOT NULL, op_id TEXT NOT NULL, seq BIGINT NOT NULL, result TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (pseudo_id, op_id))`,
`ALTER TABLE sync_entities ENABLE ROW LEVEL SECURITY`,
`ALTER TABLE sync_ops ENABLE ROW LEVEL SECURITY`,
`ALTER TABLE sync_entities FORCE ROW LEVEL SECURITY`,
`ALTER TABLE sync_ops FORCE ROW LEVEL SECURITY`,
`CREATE POLICY own_rows ON sync_entities FOR ALL TO kiva_app USING (pseudo_id = current_setting('app.pseudo_id', true)) WITH CHECK (pseudo_id = current_setting('app.pseudo_id', true))`,
`CREATE POLICY own_rows ON sync_ops FOR ALL TO kiva_app USING (pseudo_id = current_setting('app.pseudo_id', true)) WITH CHECK (pseudo_id = current_setting('app.pseudo_id', true))`,
`GRANT SELECT, INSERT, UPDATE, DELETE ON sync_entities, sync_ops TO kiva_app`,
`GRANT USAGE ON SEQUENCE sync_seq TO kiva_app`,
// ───────── Ensemble ÉDITORIAL
`CREATE TABLE contents (id TEXT PRIMARY KEY, title TEXT NOT NULL, cat TEXT NOT NULL, category TEXT NOT NULL, minutes INT NOT NULL DEFAULT 3, body JSONB NOT NULL, parcours TEXT[] NOT NULL DEFAULT '{}', sensitive BOOLEAN NOT NULL DEFAULT false,
  risk TEXT NOT NULL DEFAULT 'standard' CHECK (risk IN ('standard','eleve')), status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','approved','published','archived')),
  author_id TEXT, reviewer_id TEXT, sources TEXT, version INT NOT NULL DEFAULT 1, publish_at TIMESTAMPTZ, reviewed_at TIMESTAMPTZ, published_at TIMESTAMPTZ, review_due DATE, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE content_versions (content_id TEXT NOT NULL, version INT NOT NULL, snapshot JSONB NOT NULL, author_id TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (content_id, version))`,
`CREATE TABLE resources (id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, zone TEXT NOT NULL, hours TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')), verified_at DATE, verified_by TEXT, active BOOLEAN NOT NULL DEFAULT true, author_id TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE alert_rules (id TEXT PRIMARY KEY, ctx TEXT NOT NULL, level TEXT NOT NULL CHECK (level IN ('urgence','rapide','prochain')), text TEXT NOT NULL, action TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')), author_id TEXT, reviews TEXT[] NOT NULL DEFAULT '{}', active BOOLEAN NOT NULL DEFAULT true, published_at TIMESTAMPTZ, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE health_params (id TEXT PRIMARY KEY, key TEXT NOT NULL, value JSONB NOT NULL, status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','validated','active','superseded')), proposed_by TEXT NOT NULL, validated_by TEXT, activated_by TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), activated_at TIMESTAMPTZ)`,
`CREATE TABLE feature_flags (key TEXT PRIMARY KEY, enabled BOOLEAN NOT NULL, protected BOOLEAN NOT NULL DEFAULT false, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE app_config (key TEXT PRIMARY KEY, value JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE announcements (id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT true, created_by TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE manifests (seq BIGSERIAL PRIMARY KEY, version TEXT NOT NULL, body JSONB NOT NULL, signature TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
// ───────── Ensemble OPÉRATIONS
`CREATE TABLE staff (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, pwd_hash TEXT NOT NULL, roles TEXT[] NOT NULL, totp_secret_enc TEXT, totp_enabled BOOLEAN NOT NULL DEFAULT false, status TEXT NOT NULL DEFAULT 'active', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE staff_sessions (id TEXT PRIMARY KEY, staff_id TEXT NOT NULL REFERENCES staff(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL, revoked_at TIMESTAMPTZ)`,
`CREATE TABLE audit_log (seq BIGSERIAL PRIMARY KEY, actor TEXT, action TEXT NOT NULL, target TEXT, at TIMESTAMPTZ NOT NULL DEFAULT now(), prev_hash TEXT NOT NULL, hash TEXT NOT NULL)`,
`CREATE TABLE tasks (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('export','deletion')), state TEXT NOT NULL DEFAULT 'pending', run_after TIMESTAMPTZ NOT NULL DEFAULT now(), result_id TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE export_files (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, data_enc TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
`CREATE TABLE reports (id TEXT PRIMARY KEY, ref TEXT NOT NULL, reason TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', critical BOOLEAN NOT NULL DEFAULT false, status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','rejected')), resolution TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), resolved_at TIMESTAMPTZ)`,
`CREATE TABLE feedback (id TEXT PRIMARY KEY, ref TEXT NOT NULL, helpful BOOLEAN NOT NULL, day DATE NOT NULL DEFAULT CURRENT_DATE)`,
`CREATE TABLE analytics_events (id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, props JSONB NOT NULL DEFAULT '{}', day DATE NOT NULL DEFAULT CURRENT_DATE)`,
`INSERT INTO feature_flags (key, enabled, protected) VALUES ('alert_signs', true, true), ('emergency_resources', true, true), ('recipes', true, false), ('export', true, false)`,
`INSERT INTO app_config (key, value) VALUES ('min_app_version', '"0.0.0"')`,
];
const MIGRATIONS: string[][] = [M1];

async function migrate(db: Db) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (version INT PRIMARY KEY)');
  const done = new Set((await db.query<{ version: number }>('SELECT version FROM schema_migrations')).map((r) => r.version));
  for (let i = 0; i < MIGRATIONS.length; i++) {
    if (done.has(i + 1)) continue;
    await db.tx(async (q) => { for (const stmt of MIGRATIONS[i]) await q(stmt); await q('INSERT INTO schema_migrations (version) VALUES ($1)', [i + 1]); });
  }
}
