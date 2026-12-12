import { createCipheriv, createDecipheriv, createHash, createHmac, createPrivateKey, createPublicKey, randomBytes, randomInt, scrypt as scryptCb, sign, timingSafeEqual, verify } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number, o?: object) => Promise<Buffer>;
const SC = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export const newId = () => randomBytes(16).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const otp = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
export const hmac = (key: string | Buffer, s: string) => createHmac('sha256', key).update(s).digest('hex');

/** Empreinte lente et salée (scrypt). */
export async function hashPassword(pw: string) { const salt = randomBytes(16); const h = await scrypt(pw, salt, 64, SC); return `s2$${salt.toString('hex')}$${h.toString('hex')}`; }
export async function verifyPassword(pw: string, stored: string) {
  const [v, salt, h] = stored.split('$'); if (v !== 's2') return false;
  const got = await scrypt(pw, Buffer.from(salt, 'hex'), 64, SC); const want = Buffer.from(h, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}
export const DUMMY_HASH = 's2$' + '00'.repeat(16) + '$' + '00'.repeat(64);
const COMMON = new Set(['password', 'password1', '12345678', '123456789', '1234567890', 'azerty123', 'azertyuiop', 'motdepasse', 'motdepasse1', 'qwertyuiop', 'qwerty123', 'iloveyou', '00000000', '11111111', 'abcd1234', 'kiva1234', 'kivakiva', 'bonjour123', 'administrateur']);
/** Politique : 8 caractères minimum, refus des mots de passe courants, aucune règle de composition. */
export function passwordProblem(pw: string, identifier?: string): string | null {
  if (pw.length < 8) return 'Au moins 8 caractères.';
  const low = pw.toLowerCase();
  if (COMMON.has(low) || /^(.)\1+$/.test(pw) || /^(0123|1234|abcd|qwer|azer)/.test(low)) return 'Ce mot de passe est trop courant. Choisissez-en un autre, par exemple une phrase.';
  const local = identifier?.split('@')[0] ?? '';
  if (local.length > 3 && low.includes(local.toLowerCase())) return "Évitez d'utiliser votre identifiant dans le mot de passe.";
  return null;
}

/** Chiffrement applicatif AES-256-GCM. `aad` lie le chiffré à son contexte. */
export function seal(plain: string | Buffer, key: Buffer, aad = '') {
  const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', key, iv); if (aad) c.setAAD(Buffer.from(aad));
  const enc = Buffer.concat([c.update(plain), c.final()]); return `g1.${iv.toString('base64url')}.${c.getAuthTag().toString('base64url')}.${enc.toString('base64url')}`;
}
export function open(sealed: string, key: Buffer, aad = ''): Buffer {
  const [v, iv, tag, enc] = sealed.split('.'); if (v !== 'g1') throw new Error('format inconnu');
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url')); if (aad) d.setAAD(Buffer.from(aad)); d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64url')), d.final()]);
}
export const newKey = () => randomBytes(32);

export const normIdentifier = (s: string) => { const t = s.trim().toLowerCase(); return t.includes('@') ? t : t.replace(/[\s.-]/g, ''); };
export const identifierKind = (s: string): 'email' | 'phone' | null => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? 'email' : /^\+?\d{8,15}$/.test(s) ? 'phone' : null;

/** Signature Ed25519 des manifestes de contenu (SYN-008). */
const PKCS8 = Buffer.from('302e020100300506032b657004220420', 'hex');
export const signingKeys = (seed: Buffer) => { const priv = createPrivateKey({ key: Buffer.concat([PKCS8, seed]), format: 'der', type: 'pkcs8' }); return { priv, pub: createPublicKey(priv) }; };
export const signJson = (data: string, seed: Buffer) => sign(null, Buffer.from(data), signingKeys(seed).priv).toString('base64url');
export const verifyJson = (data: string, sig: string, seed: Buffer) => verify(null, Buffer.from(data), signingKeys(seed).pub, Buffer.from(sig, 'base64url'));
export const publicKeyB64 = (seed: Buffer) => signingKeys(seed).pub.export({ format: 'der', type: 'spki' }).toString('base64url');
/** JSON canonique (clés triées) pour signer et vérifier de façon stable. */
export const canonical = (v: unknown): string => Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonical((v as Record<string, unknown>)[k])).join(',')}}` : JSON.stringify(v);

/* ---- TOTP (RFC 6238) pour le back-office (SEC-005) ---- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const b32encode = (b: Buffer) => { let bits = '', out = ''; for (const x of b) bits += x.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return out; };
const b32decode = (s: string) => { let bits = ''; for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, '0'); const out: number[] = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
export const totpAt = (secret: string, t = Date.now()) => { const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(t / 30000))); const h = createHmac('sha1', b32decode(secret)).update(counter).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0'); };
export const totpValid = (secret: string, code: string) => [-1, 0, 1].some((w) => totpAt(secret, Date.now() + w * 30000) === code);
export const newTotpSecret = () => b32encode(randomBytes(20));
