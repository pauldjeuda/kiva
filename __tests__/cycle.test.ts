import { addDays, cycleInfo, iso, parseIso, pastCycles, pregnancyWeeks, cycleStats } from '../src/lib/cycle';

const days = (start: string, n: number) => Array.from({ length: n }, (_, i) => iso(addDays(parseIso(start), i)));

describe('moteur du cycle', () => {
  it('sans donnée : pas d’estimation, valeurs par défaut', () => {
    const info = cycleInfo([]);
    expect(info.hasData).toBe(false);
    expect(info.nextStart).toBeNull();
    expect(info.cycleLength).toBe(28);
  });
  it('calcule la durée moyenne à partir des cycles saisis', () => {
    const p = [...days('2026-01-01', 5), ...days('2026-01-29', 5), ...days('2026-02-26', 5)];
    const c = pastCycles(p);
    expect(c.map((x) => x.length)).toEqual([28, 28, null]);
    expect(cycleStats(p).lowData).toBe(true);
  });
  it('ne compte pas les cycles exclus', () => {
    const p = [...days('2026-01-01', 5), ...days('2026-01-29', 5), ...days('2026-02-26', 5)];
    expect(cycleStats(p, ['2026-01-01']).count).toBe(1);
  });
});

describe('datation de grossesse', () => {
  it('SA à partir des dernières règles', () => {
    const w = pregnancyWeeks('2026-01-01', 'ddr', parseIso('2026-05-21'));
    expect(w.saWeeks).toBe(20);
    expect(iso(w.dpa)).toBe('2026-10-08');
  });
  it('SA à partir de la date prévue', () => {
    const w = pregnancyWeeks('2026-10-08', 'dpa', parseIso('2026-05-21'));
    expect(w.saWeeks).toBe(20);
  });
});
