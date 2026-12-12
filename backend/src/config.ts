import { createHmac } from 'node:crypto';
export interface Config {
  port: number; databaseUrl: string | null; pgliteDir: string | null; jwtSecret: string; kek: Buffer; pepper: string; signingSeed: Buffer;
  accessTtlSec: number; staffTtlSec: number; refreshTtlDays: number; sessionInactiveDays: number; otpTtlMin: number; otpMaxAttempts: number;
  noticeVersion: string; exportLinkDays: number; deletionGraceDays: number;
  corsOrigins: string[]; exposeCodes: boolean; env: string; minCohort: number;
}
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const prod = env.NODE_ENV === 'production';
  const need = (k: string, dev: string) => { const v = env[k]; if (v) return v; if (prod) throw new Error(`Variable d'environnement manquante : ${k}`); return dev; };
  const key = need('DATA_ENCRYPTION_KEY', '0'.repeat(64));
  if (!/^[0-9a-f]{64}$/i.test(key)) throw new Error('DATA_ENCRYPTION_KEY doit être 64 caractères hexadécimaux (32 octets).');
  const kek = Buffer.from(key, 'hex');
  const derive = (label: string) => createHmac('sha256', kek).update(label).digest();
  return {
    port: Number(env.PORT ?? 8080), databaseUrl: env.DATABASE_URL ?? null, pgliteDir: env.PGLITE_DIR ?? null,
    jwtSecret: need('JWT_SECRET', 'dev-secret-change-me-dev-secret-change-me'), kek, pepper: derive('pepper').toString('hex'), signingSeed: derive('manifest-signing'),
    accessTtlSec: 15 * 60, staffTtlSec: 30 * 60, refreshTtlDays: 90, sessionInactiveDays: 90, otpTtlMin: 10, otpMaxAttempts: 5,
    noticeVersion: env.NOTICE_VERSION ?? '2025-01', exportLinkDays: 7, deletionGraceDays: 7, minCohort: 10,
    corsOrigins: (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    exposeCodes: !prod && env.EXPOSE_OTP !== 'false', env: env.NODE_ENV ?? 'development',
  };
}
