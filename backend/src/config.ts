export interface Config {
  port: number; databaseUrl: string | null; pgliteDir: string | null; jwtSecret: string; dataKey: Buffer;
  accessTtlSec: number; refreshTtlDays: number; otpTtlMin: number; adminEmail: string | null; adminPassword: string | null;
  corsOrigins: string[]; exposeCodes: boolean; env: string;
}
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const prod = env.NODE_ENV === 'production';
  const need = (k: string, dev: string) => { const v = env[k]; if (v) return v; if (prod) throw new Error(`Variable d'environnement manquante : ${k}`); return dev; };
  const key = need('DATA_ENCRYPTION_KEY', '0'.repeat(64));
  if (!/^[0-9a-f]{64}$/i.test(key)) throw new Error('DATA_ENCRYPTION_KEY doit être 64 caractères hexadécimaux (32 octets).');
  return {
    port: Number(env.PORT ?? 8080), databaseUrl: env.DATABASE_URL ?? null, pgliteDir: env.PGLITE_DIR ?? null,
    jwtSecret: need('JWT_SECRET', 'dev-secret-change-me-dev-secret-change-me'), dataKey: Buffer.from(key, 'hex'),
    accessTtlSec: 15 * 60, refreshTtlDays: 60, otpTtlMin: 10,
    adminEmail: env.ADMIN_EMAIL ?? null, adminPassword: env.ADMIN_PASSWORD ?? null,
    corsOrigins: (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    exposeCodes: !prod && env.EXPOSE_OTP !== 'false', env: env.NODE_ENV ?? 'development',
  };
}
