import { addDays, diffDays, iso, parseIso, today } from './cycle';
import { getState, setState, uid } from './store';

/** Règles : toutes les saisies sont des dates calendaires sans heure (cahier 2.4.7). */
export function syncOpenPeriod() {
  const s = getState();
  if (!s.periodOpen || !s.periodDays.length) return;
  const sorted = [...s.periodDays].sort();
  const last = parseIso(sorted[sorted.length - 1]);
  const gap = diffDays(today(), last);
  if (gap <= 0) return;
  if (gap > 10) { setState({ periodOpen: false }); return; } // fin proposée gentiment, jamais supposée
  const add: string[] = [];
  for (let i = 1; i <= gap; i++) add.push(iso(addDays(last, i)));
  setState({ periodDays: [...s.periodDays, ...add] });
}
export interface Undo { label: string; run: () => void }
const snapshot = () => { const s = getState(); return { periodDays: s.periodDays, periodOpen: s.periodOpen, flow: s.flow, spotting: s.spotting }; };
const undoer = (label: string): Undo => { const snap = snapshot(); return { label: 'Annuler', run: () => setState(snap) }; };

export function startPeriodToday(): { undo: Undo } {
  const u = undoer('règles');
  const t = iso(today());
  setState((s) => ({ periodDays: Array.from(new Set([...s.periodDays, t])), periodOpen: true, spotting: s.spotting.filter((d) => d !== t) }));
  return { undo: u };
}
export function endPeriodToday(): { undo: Undo } {
  const u = undoer('fin');
  setState({ periodOpen: false });
  return { undo: u };
}
/** Saisit une période complète (début + fin facultative). Retourne une erreur lisible en cas de conflit. */
export function savePeriod(start: string, end?: string | null): { ok: true; undo: Undo } | { ok: false; error: string } {
  const t = iso(today());
  if (start > t) return { ok: false, error: 'Une date future ne peut pas être enregistrée comme règles réelles.' };
  if (end && end < start) return { ok: false, error: 'La fin des règles ne peut pas précéder leur début.' };
  if (end && end > t) return { ok: false, error: 'La date de fin ne peut pas être dans le futur.' };
  const u = undoer('règles');
  const last = end ?? t;
  const days: string[] = [];
  for (let d = parseIso(start); iso(d) <= (end ? last : start); d = addDays(d, 1)) days.push(iso(d));
  setState((s) => ({ periodDays: Array.from(new Set([...s.periodDays, ...days])), periodOpen: !end && start >= iso(addDays(today(), -1)), spotting: s.spotting.filter((x) => !days.includes(x)) }));
  return { ok: true, undo: u };
}
export function toggleSpotting(d: string) {
  setState((s) => ({ spotting: s.spotting.includes(d) ? s.spotting.filter((x) => x !== d) : [...s.spotting, d], periodDays: s.periodDays.filter((x) => x !== d) }));
}
export function removePeriodDay(d: string): Undo {
  const u = undoer('jour');
  setState((s) => ({ periodDays: s.periodDays.filter((x) => x !== d), flow: Object.fromEntries(Object.entries(s.flow).filter(([k]) => k !== d)) }));
  return u;
}
export function deleteJournal(d: string): Undo {
  const s0 = getState().journal;
  setState((s) => { const j = { ...s.journal }; delete j[d]; return { journal: j }; });
  return { label: 'Annuler', run: () => setState({ journal: s0 }) };
}
export function eraseCycleHistory() { setState({ periodDays: [], periodOpen: false, spotting: [], flow: {}, journal: {}, excludedCycles: [] }); }
export function eraseSensitive(which: 'cycle' | 'grossesse' | 'all') {
  if (which === 'cycle') eraseCycleHistory();
  if (which === 'grossesse') setState({ pregnancy: null, pregJournal: [], rdvs: [], questions: [], measures: [], cpn: [], bag: [], birthPlan: { structure: '', person: '', transport: '', wishes: '' }, memoryNotes: [] });
}
export const newId = uid;
