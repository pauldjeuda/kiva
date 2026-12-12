jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() }));
import { generateKeyPairSync, sign } from 'node:crypto';
import { canonical, verifyManifest, versionLt } from '../src/lib/remote';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const pub = publicKey.export({ format: 'der', type: 'spki' }).toString('base64url');
const manifest = { version: 'abc', items: [{ id: 'a', type: 'article', version: 2, hash: 'x' }], config: { minAppVersion: '0.1.0', flags: { recipes: true } } };
const sig = sign(null, Buffer.from(canonical(manifest)), privateKey).toString('base64url');

describe('manifeste signé', () => {
  it('accepte un manifeste authentique (même ordre de clés ou non)', () => {
    expect(verifyManifest(manifest, sig, pub)).toBe(true);
    expect(verifyManifest(JSON.parse(JSON.stringify({ config: manifest.config, items: manifest.items, version: 'abc' })), sig, pub)).toBe(true);
  });
  it('refuse un manifeste modifié, une signature fausse ou une autre clé', () => {
    expect(verifyManifest({ ...manifest, version: 'zzz' }, sig, pub)).toBe(false);
    expect(verifyManifest(manifest, sig.slice(2) + 'AA', pub)).toBe(false);
    const other = generateKeyPairSync('ed25519').publicKey.export({ format: 'der', type: 'spki' }).toString('base64url');
    expect(verifyManifest(manifest, sig, other)).toBe(false);
    expect(verifyManifest(manifest, 'pas-une-signature', pub)).toBe(false);
  });
  it('compare les versions', () => { expect(versionLt('0.1.9', '0.2.0')).toBe(true); expect(versionLt('1.0.0', '0.9.9')).toBe(false); expect(versionLt('0.1.0', '0.1.0')).toBe(false); });
});
