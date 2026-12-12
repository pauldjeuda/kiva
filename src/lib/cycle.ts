/**
 * Moteur d'estimation du cycle (voir cahier de projet, vol. 3).
 * Tous les paramètres sont configurables et à valider médicalement : ce sont des ESTIMATIONS.
 */
export const CYCLE_CONFIG = {
  defaultCycleLength: 28,
  defaultPeriodLength: 5,
  /** Jours entre l'ovulation estimée et les règles suivantes (valeur reprise de la maquette, à valider). */
  ovulationBeforeNext: 11,
  fertileBefore: 3,
  fertileAfter: 1,
  /** Marge d'incertitude affichée autour des règles prévues. */
  predictedBefore: 1,
  predictedAfter: 2,
};

export const iso = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
export const parseIso = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const addDays = (d: Date, n: number) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};
export const diffDays = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86400000);
export const today = () => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
};

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const monthName = (m: number) => MONTHS[m];
export const fmtShort = (d: Date) => `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
export const fmtLong = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const fmtFull = (d: Date) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Regroupe les jours de règles saisis en débuts de cycle (un trou > 1 jour = nouveau cycle). */
export function periodStarts(periodDays: string[]): Date[] {
  const sorted = [...periodDays].sort();
  const starts: Date[] = [];
  let prev: Date | null = null;
  for (const s of sorted) {
    const d = parseIso(s);
    if (!prev || diffDays(d, prev) > 1) starts.push(d);
    prev = d;
  }
  return starts;
}

export interface PastCycle { start: Date; length: number | null; periodLength: number }
export function pastCycles(periodDays: string[]): PastCycle[] {
  const starts = periodStarts(periodDays);
  const set = new Set(periodDays);
  return starts.map((start, i) => {
    let pl = 0;
    while (set.has(iso(addDays(start, pl)))) pl++;
    const next = starts[i + 1];
    return { start, length: next ? diffDays(next, start) : null, periodLength: pl };
  });
}

export interface CycleInfo {
  hasData: boolean;
  cycleLength: number;
  periodLength: number;
  lastStart: Date | null;
  dayOfCycle: number | null;
  nextStart: Date | null;
  ovulation: Date | null;
  irregular: boolean;
}
export function cycleInfo(periodDays: string[], ref: Date = today()): CycleInfo {
  const cycles = pastCycles(periodDays).filter((c) => c.start <= ref);
  if (!cycles.length)
    return { hasData: false, cycleLength: CYCLE_CONFIG.defaultCycleLength, periodLength: CYCLE_CONFIG.defaultPeriodLength, lastStart: null, dayOfCycle: null, nextStart: null, ovulation: null, irregular: false };
  const done = cycles.filter((c) => c.length !== null).slice(-6);
  const lens = done.map((c) => c.length as number);
  const cycleLength = lens.length ? Math.round(lens.reduce((a, b) => a + b, 0) / lens.length) : CYCLE_CONFIG.defaultCycleLength;
  const pls = cycles.map((c) => c.periodLength).filter(Boolean);
  const periodLength = pls.length ? Math.round(pls.reduce((a, b) => a + b, 0) / pls.length) : CYCLE_CONFIG.defaultPeriodLength;
  const last = cycles[cycles.length - 1];
  const nextStart = addDays(last.start, cycleLength);
  const irregular = lens.length >= 2 && Math.max(...lens) - Math.min(...lens) > 7;
  return {
    hasData: true, cycleLength, periodLength, lastStart: last.start,
    dayOfCycle: diffDays(ref, last.start) + 1, nextStart,
    ovulation: addDays(nextStart, -CYCLE_CONFIG.ovulationBeforeNext), irregular,
  };
}

export type DayKind = 'period' | 'predicted' | 'fertile' | 'ovulation' | 'none';
export function dayKind(d: Date, periodDays: Set<string>, info: CycleInfo): DayKind {
  if (periodDays.has(iso(d))) return 'period';
  if (!info.hasData || !info.nextStart || !info.ovulation) return 'none';
  const ref = today();
  if (d > ref) {
    // projections : on répète le cycle moyen
    let ns = info.nextStart;
    let ov = info.ovulation;
    for (let i = 0; i < 12; i++) {
      if (diffDays(d, ov) === 0) return 'ovulation';
      if (diffDays(d, ov) >= -CYCLE_CONFIG.fertileBefore && diffDays(d, ov) <= CYCLE_CONFIG.fertileAfter) return 'fertile';
      const off = diffDays(d, ns);
      if (off >= -CYCLE_CONFIG.predictedBefore && off <= CYCLE_CONFIG.predictedAfter) return 'predicted';
      if (d < addDays(ns, -CYCLE_CONFIG.predictedBefore - 1) && i > 0) break;
      ns = addDays(ns, info.cycleLength);
      ov = addDays(ov, info.cycleLength);
    }
  }
  return 'none';
}

/** Numéro de jour du cycle pour une date donnée (peut être estimé pour le futur). */
export function cycleDayFor(d: Date, info: CycleInfo): { n: number; estimated: boolean } | null {
  if (!info.lastStart) return null;
  const off = diffDays(d, info.lastStart);
  if (off < 0) {
    // jour d'un cycle passé : on cherche depuis le début le plus proche
    return { n: off + 1, estimated: false };
  }
  const n = (off % info.cycleLength) + 1;
  return { n, estimated: off + 1 > info.cycleLength };
}

/** Datation de grossesse (SA / SG). */
export function pregnancyWeeks(refDate: string, method: 'ddr' | 'echo' | 'dpa', ref: Date = today()) {
  const d = parseIso(refDate);
  let ddr = d;
  if (method === 'dpa') ddr = addDays(d, -280);
  const days = diffDays(ref, ddr);
  const dpa = addDays(ddr, 280);
  return { saWeeks: Math.floor(days / 7), saDays: days % 7, dpa, daysLeft: diffDays(dpa, ref), ddr };
}

/* ---------- Ajouts mobile : statistiques, signaux d'orientation (cahier 3.1, 3.2) ---------- */
export interface CycleStats { count: number; avgCycle: number | null; avgPeriod: number | null; minCycle: number | null; maxCycle: number | null; variation: number | null; lowData: boolean }
export function cycleStats(periodDays: string[], excluded: string[] = []): CycleStats {
  const done = pastCycles(periodDays).filter((c) => c.length !== null && !excluded.includes(iso(c.start)));
  const lens = done.map((c) => c.length as number);
  const pls = pastCycles(periodDays).filter((c) => !excluded.includes(iso(c.start))).map((c) => c.periodLength).filter(Boolean);
  const avg = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);
  return {
    count: done.length, avgCycle: avg(lens), avgPeriod: avg(pls),
    minCycle: lens.length ? Math.min(...lens) : null, maxCycle: lens.length ? Math.max(...lens) : null,
    variation: lens.length > 1 ? Math.max(...lens) - Math.min(...lens) : null, lowData: done.length < 3,
  };
}
export interface Signal { id: string; text: string; level: 'info' | 'consulter' }
/** Signaux d'orientation — informatifs, jamais un diagnostic. Seuils configurables, à valider médicalement. */
export const SIGNAL_CONFIG = { shortCycle: 21, longCycle: 38, lateDays: 7, longPeriod: 8 };
export function orientationSignals(periodDays: string[], info: CycleInfo, ref: Date = today()): Signal[] {
  const out: Signal[] = [];
  const cycles = pastCycles(periodDays).filter((c) => c.length !== null);
  const last = cycles[cycles.length - 1];
  if (last && last.length! < SIGNAL_CONFIG.shortCycle) out.push({ id: 'court', level: 'consulter', text: `Votre dernier cycle a duré ${last.length} jours, ce qui est plus court que d'habitude. Un professionnel de santé peut en parler avec vous si cela se répète.` });
  if (last && last.length! > SIGNAL_CONFIG.longCycle) out.push({ id: 'long', level: 'consulter', text: `Votre dernier cycle a duré ${last.length} jours, ce qui est plus long que d'habitude. Si cela se répète, un professionnel de santé peut vous aider.` });
  const lastP = pastCycles(periodDays).slice(-1)[0];
  if (lastP && lastP.periodLength > SIGNAL_CONFIG.longPeriod) out.push({ id: 'regles-longues', level: 'consulter', text: `Vos dernières règles ont duré ${lastP.periodLength} jours. Si elles sont souvent longues ou très abondantes, parlez-en à un professionnel de santé.` });
  if (info.nextStart && diffDays(ref, info.nextStart) > 0) {
    const late = diffDays(ref, info.nextStart);
    out.push({ id: 'retard', level: late >= SIGNAL_CONFIG.lateDays ? 'consulter' : 'info', text: 'Les cycles varient. Si vous avez un retard inhabituel, un professionnel de santé peut vous aider.' });
  }
  return out;
}
export const todayIso = () => iso(today());
export const weekdayShort = (d: Date) => ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][d.getDay()];
export const fmtDateIso = (s: string) => `${fmtLong(parseIso(s))} ${parseIso(s).getFullYear()}`;
export const isFuture = (s: string) => s > iso(today());

/** Phase estimée (libellé neutre, toujours une estimation). */
export function phaseOf(info: CycleInfo, periodSet: Set<string>): string {
  if (!info.hasData || !info.dayOfCycle) return 'Phase inconnue';
  if (periodSet.has(iso(today()))) return 'Règles';
  if (info.ovulation) {
    const o = diffDays(today(), info.ovulation);
    if (o >= -CYCLE_CONFIG.fertileBefore && o <= CYCLE_CONFIG.fertileAfter) return 'Fenêtre fertile estimée';
    if (o < 0) return 'Phase folliculaire estimée';
  }
  return 'Phase lutéale estimée';
}
