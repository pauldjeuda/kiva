import type { AppState, JournalEntry, Measure, PregEntry, Question, Rdv } from './store';

/**
 * Correspondance état de l'application ↔ entités synchronisées (cahier 5.3 : une entité = une unité de conflit).
 * Un jour de journal, une règle, un rendez-vous… sont des entités distinctes : deux appareils qui modifient des
 * éléments différents ne se gênent jamais. Le code de verrouillage et les réglages propres à l'appareil ne partent jamais.
 */
export interface Entity { type: string; id: string; data: Record<string, unknown> }
export const entityKey = (type: string, id: string) => `${type}/${id}`;
export const splitKey = (k: string) => { const i = k.indexOf('/'); return { type: k.slice(0, i), id: k.slice(i + 1) }; };
/** Types qui exigent le consentement « notes » (CS-04). */
export const NOTE_TYPES = new Set(['note', 'preg_journal', 'measure', 'memory_note']);

type Flow = AppState['flow'][string];
const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export function toEntities(s: AppState): Map<string, Entity> {
  const m = new Map<string, Entity>();
  const put = (type: string, id: string, data: Record<string, unknown>) => m.set(entityKey(type, id), { type, id, data: clone(data) });
  const days = new Set<string>([...Object.keys(s.journal), ...Object.keys(s.flow), ...s.spotting]);
  for (const d of days) put('daily', d, { journal: s.journal[d], flow: s.flow[d], spotting: s.spotting.includes(d) || undefined });
  for (const d of s.periodDays) put('period_day', d, { on: true });
  put('cycle_settings', 'main', { cycleSettings: s.cycleSettings, excludedCycles: s.excludedCycles, periodOpen: s.periodOpen, habits: s.habits });
  if (s.pregnancy) put('pregnancy', 'main', s.pregnancy as unknown as Record<string, unknown>);
  put('parcours', 'main', { parcours: s.parcours, parcoursHistory: s.parcoursHistory, pp: s.pp, perte: s.perte });
  for (const e of s.pregJournal) put('preg_journal', e.id, e as unknown as Record<string, unknown>);
  for (const r of s.rdvs) put('rdv', r.id, r as unknown as Record<string, unknown>);
  for (const q of s.questions) put('question', q.id, q as unknown as Record<string, unknown>);
  for (const x of s.measures) put('measure', x.id, x as unknown as Record<string, unknown>);
  for (const n of s.memoryNotes) put('memory_note', n.id, n as unknown as Record<string, unknown>);
  put('checklist', 'main', { cpn: s.cpn, bag: s.bag });
  put('birth_plan', 'main', s.birthPlan as unknown as Record<string, unknown>);
  put('shopping', 'main', { shopping: s.shopping, pantry: s.pantry, servings: s.servings });
  put('fav', 'main', { favorites: s.favorites });
  put('settings', 'main', { name: s.name, language: s.language, largeText: s.largeText, discreet: s.discreet, hidePreview: s.hidePreview, notif: s.notif, hiddenTopics: s.hiddenTopics, hideFeed: s.hideFeed, trusted: s.trusted, measuresOn: s.measuresOn });
  return m;
}

/** Reconstruit les champs synchronisés de l'état à partir d'un ensemble d'entités (les champs absents restent ceux de `base`). */
export function fromEntities(m: Map<string, Entity>, base: AppState): Partial<AppState> {
  const of = (type: string) => [...m.values()].filter((e) => e.type === type);
  const one = (type: string) => m.get(entityKey(type, 'main'))?.data;
  const out: Partial<AppState> = {};
  const journal: Record<string, JournalEntry> = {}; const flow: Record<string, Flow> = {}; const spotting: string[] = [];
  for (const e of of('daily')) { const d = e.data as { journal?: JournalEntry; flow?: Flow; spotting?: boolean }; if (d.journal) journal[e.id] = d.journal; if (d.flow) flow[e.id] = d.flow; if (d.spotting) spotting.push(e.id); }
  out.journal = journal; out.flow = flow; out.spotting = spotting.sort();
  out.periodDays = of('period_day').map((e) => e.id).sort();
  const cs = one('cycle_settings') as { cycleSettings?: AppState['cycleSettings']; excludedCycles?: string[]; periodOpen?: boolean; habits?: string[] } | undefined;
  if (cs) { if (cs.cycleSettings) out.cycleSettings = { ...base.cycleSettings, ...cs.cycleSettings }; if (cs.excludedCycles) out.excludedCycles = cs.excludedCycles; if (cs.periodOpen !== undefined) out.periodOpen = cs.periodOpen; if (cs.habits) out.habits = cs.habits; }
  out.pregnancy = (one('pregnancy') as unknown as AppState['pregnancy']) ?? null;
  const pc = one('parcours') as { parcours?: AppState['parcours']; parcoursHistory?: AppState['parcoursHistory']; pp?: AppState['pp']; perte?: AppState['perte'] } | undefined;
  if (pc) { if (pc.parcours) out.parcours = pc.parcours; out.parcoursHistory = pc.parcoursHistory ?? []; out.pp = pc.pp ?? null; out.perte = pc.perte ?? null; }
  const byDate = <T extends { date: string }>(a: T[]) => a.sort((x, y) => x.date.localeCompare(y.date));
  out.pregJournal = byDate(of('preg_journal').map((e) => e.data as unknown as PregEntry));
  out.rdvs = byDate(of('rdv').map((e) => e.data as unknown as Rdv));
  out.questions = of('question').map((e) => e.data as unknown as Question);
  out.measures = byDate(of('measure').map((e) => e.data as unknown as Measure));
  out.memoryNotes = byDate(of('memory_note').map((e) => e.data as unknown as AppState['memoryNotes'][number]));
  const cl = one('checklist') as { cpn?: string[]; bag?: string[] } | undefined; if (cl) { out.cpn = cl.cpn ?? []; out.bag = cl.bag ?? []; }
  const bp = one('birth_plan'); if (bp) out.birthPlan = { ...base.birthPlan, ...(bp as AppState['birthPlan']) };
  const sh = one('shopping') as { shopping?: AppState['shopping']; pantry?: string[]; servings?: number } | undefined; if (sh) { out.shopping = sh.shopping ?? []; out.pantry = sh.pantry ?? []; if (sh.servings) out.servings = sh.servings; }
  const fav = one('fav') as { favorites?: string[] } | undefined; if (fav) out.favorites = fav.favorites ?? [];
  const st = one('settings') as Partial<AppState> | undefined; if (st) { for (const k of ['name', 'language', 'largeText', 'discreet', 'hidePreview', 'notif', 'hiddenTopics', 'hideFeed', 'trusted', 'measuresOn'] as const) if (st[k] !== undefined) (out as Record<string, unknown>)[k] = st[k]; }
  return out;
}

/** JSON à clés triées : empreinte stable d'une entité. */
export const stable = (v: unknown): string => Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => JSON.stringify(k) + ':' + stable((v as Record<string, unknown>)[k])).join(',')}}` : JSON.stringify(v) ?? 'null';
