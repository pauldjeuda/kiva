import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number) => Promise<Buffer>;

export const newId = () => randomBytes(12).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const otp = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

export async function hashPassword(pw: string) { const salt = randomBytes(16); const h = await scrypt(pw, salt, 64); return `s1$${salt.toString('hex')}$${h.toString('hex')}`; }
export async function verifyPassword(pw: string, stored: string) {
  const [v, salt, h] = stored.split('$'); if (v !== 's1') return false;
  const got = await scrypt(pw, Buffer.from(salt, 'hex'), 64); const want = Buffer.from(h, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}
/** Chiffrement au repos AES-256-GCM des sauvegardes. */
export function seal(plain: string, key: Buffer) {
  const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]); return `g1.${iv.toString('base64url')}.${c.getAuthTag().toString('base64url')}.${enc.toString('base64url')}`;
}
export function open(sealed: string, key: Buffer) {
  const [v, iv, tag, enc] = sealed.split('.'); if (v !== 'g1') throw new Error('format inconnu');
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url')); d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64url')), d.final()]).toString('utf8');
}
export const normIdentifier = (s: string) => { const t = s.trim().toLowerCase(); return t.includes('@') ? t : t.replace(/[\s.-]/g, ''); };
export const identifierKind = (s: string): 'email' | 'phone' | null => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? 'email' : /^\+?\d{8,15}$/.test(s) ? 'phone' : null;
