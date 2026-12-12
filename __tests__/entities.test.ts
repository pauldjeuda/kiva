jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn() }));
import { blank, demoState } from '../src/lib/store';
import { entityKey, fromEntities, stable, toEntities } from '../src/lib/entities';

const full = () => ({ ...blank(), ...demoState('grossesse'), pin: 'secret-hash', pinEnabled: true } as ReturnType<typeof blank>);

describe('entités de synchronisation', () => {
  it('ne contient jamais le code de verrouillage ni les réglages propres à l’appareil', () => {
    const json = JSON.stringify([...toEntities(full()).values()]);
    expect(json).not.toContain('secret-hash'); expect(json).not.toContain('"pin"'); expect(json).not.toContain('biometric'); expect(json).not.toContain('lockDelay');
  });
  it('aller-retour sans perte : état → entités → état', () => {
    const s = full(); const back = { ...s, ...fromEntities(toEntities(s), blank()) };
    for (const k of ['periodDays', 'journal', 'flow', 'pregnancy', 'rdvs', 'questions', 'favorites', 'cpn', 'bag', 'name', 'parcours'] as const) expect(stable(back[k])).toBe(stable(s[k]));
  });
  it('un élément supprimé ailleurs disparaît de l’état', () => {
    const s = full(); const m = toEntities(s); const rdv = s.rdvs[0]; m.delete(entityKey('rdv', rdv.id));
    expect(fromEntities(m, s).rdvs).toHaveLength(s.rdvs.length - 1);
  });
  it('chaque jour du journal est une entité distincte', () => {
    const m = toEntities(full()); expect([...m.keys()].filter((k) => k.startsWith('daily/')).length).toBeGreaterThanOrEqual(2);
  });
  it('empreinte stable quel que soit l’ordre des clés', () => { expect(stable({ a: 1, b: { c: 2, d: 3 } })).toBe(stable({ b: { d: 3, c: 2 }, a: 1 })); });
});
