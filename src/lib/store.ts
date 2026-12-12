import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDays, iso, today } from './cycle';

export type Parcours = 'cycle' | 'conception' | 'grossesse' | 'postpartum' | 'perte' | 'explorer';
export type Flow = 'spotting' | 'leger' | 'moyen' | 'abondant';
export interface JournalEntry {
  mood?: string; energy?: string; pain?: string; painZone?: string; symptoms: string[]; sleep?: string; note: string;
  fertility?: string[]; sex?: 'oui-protege' | 'oui-non-protege' | 'non'; severe?: boolean;
}
export interface Rdv { id: string; type: string; title: string; date: string; time: string; place: string; note: string; remind: boolean; done?: boolean }
export interface PregEntry { id: string; date: string; mood?: string; symptoms: string[]; note: string; severe?: boolean }
export interface Question { id: string; text: string; done: boolean; rdvId?: string }
export interface ShopItem { id: string; text: string; done: boolean }
export interface Measure { id: string; date: string; kind: 'poids' | 'tension' | 'autre'; value: string }
export interface NotifCfg { on: boolean; time?: string }

export interface AppState {
  // — démarrage
  onbStep: string; onboarded: boolean; ageBand: "minor" | "adult" | null; consentSensitive: boolean; privacyAck: boolean; remindersAsked: boolean;
  // — profil
  name: string; parcours: Parcours; parcoursHistory: { id: string; from: Parcours | null; to: Parcours; date: string }[];
  language: 'fr' | 'en'; largeText: boolean;
  // — confidentialité & sécurité
  discreet: boolean; pinEnabled: boolean; pin: string | null; biometric: boolean; hidePreview: boolean; lockDelay: 0 | 1 | 5; locked: boolean;
  consents: { analytics: boolean; personalize: boolean; sync: boolean; notes?: boolean };
  // — cycle
  periodDays: string[]; periodOpen: boolean; spotting: string[]; flow: Record<string, Flow>; journal: Record<string, JournalEntry>; excludedCycles: string[];
  cycleSettings: { cycleLength: number | null; periodLength: number | null; goal: 'comprendre' | 'concevoir'; situations: string[]; paused: boolean; showFertility: boolean; sensitiveSex: boolean; sensitiveFertility: boolean };
  // — conception
  habits: string[];
  // — grossesse
  pregnancy: { method: 'ddr' | 'echo' | 'dpa'; date: string; convention: 'SA' | 'SG'; countdown: boolean; history: { date: string; savedAt: string }[] } | null;
  pregJournal: PregEntry[]; rdvs: Rdv[]; questions: Question[]; measures: Measure[]; measuresOn: boolean;
  cpn: string[]; bag: string[]; birthPlan: { structure: string; person: string; transport: string; wishes: string };
  // — post-partum
  pp: { birthDate: string | null; mode: 'basse' | 'cesarienne' | null; feeding: 'oui' | 'non' | 'mixte' | null; hiddenAxes: string[] } | null;
  // — perte
  perte: { formulation: string; date: string | null; hide: boolean; stopReminders: boolean; keep: 'archive' | 'erase' | null; souvenirOn: boolean; hiddenThemes: string[] } | null;
  memoryNotes: { id: string; date: string; text: string }[];
  // — contenus
  favorites: string[]; pantry: string[]; servings: number; shopping: ShopItem[]; hideFeed: boolean; hiddenTopics: string[]; feedback: Record<string, boolean>;
  reports: { id: string; ref: string; reason: string; text: string; date: string }[]; recents: string[]; tipSeen: string[];
  // — rappels
  notif: { journal: NotifCfg; regles: NotifCfg; rdv: NotifCfg & { lead: 'veille' | '2h' | 'jour' }; conseil: NotifCfg; quiet: boolean };
  // — compte
  account: { mode: 'guest' | 'account'; identifier: string | null; verified: boolean; syncPending: boolean };
  devices: { id: string; name: string; current: boolean; last: string }[];
  trusted: { name: string; phone: string } | null;
  sessionExpired: boolean; conflict: boolean;
  seeded: boolean;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const KEY = 'kiva.state.v2';

export const blank = (): AppState => ({
  onbStep: 'splash', onboarded: false, ageBand: null, consentSensitive: false, privacyAck: false, remindersAsked: false,
  name: '', parcours: 'explorer', parcoursHistory: [], language: 'fr', largeText: false,
  discreet: false, pinEnabled: false, pin: null, biometric: false, hidePreview: true, lockDelay: 0, locked: false,
  consents: { analytics: false, personalize: true, sync: false },
  periodDays: [], periodOpen: false, spotting: [], flow: {}, journal: {}, excludedCycles: [],
  cycleSettings: { cycleLength: null, periodLength: null, goal: 'comprendre', situations: [], paused: false, showFertility: true, sensitiveSex: false, sensitiveFertility: false },
  habits: [],
  pregnancy: null, pregJournal: [], rdvs: [], questions: [], measures: [], measuresOn: false, cpn: [], bag: [], birthPlan: { structure: '', person: '', transport: '', wishes: '' },
  pp: null, perte: null, memoryNotes: [],
  favorites: [], pantry: [], servings: 4, shopping: [], hideFeed: false, hiddenTopics: [], feedback: {}, reports: [], recents: [], tipSeen: [],
  notif: { journal: { on: false, time: '20:00' }, regles: { on: false }, rdv: { on: false, lead: 'veille' }, conseil: { on: false, time: '09:00' }, quiet: true },
  account: { mode: 'guest', identifier: null, verified: false, syncPending: false },
  devices: [{ id: 'd1', name: 'Ce téléphone', current: true, last: "Aujourd'hui" }],
  trusted: null, sessionExpired: false, conflict: false, seeded: false,
});

/** DONNÉES DE DÉMONSTRATION LOCALES — jeu d'exemple facultatif (Profil > Aide et à propos). */
export function demoState(parcours: Parcours = 'cycle'): Partial<AppState> {
  const t = today();
  const start = addDays(t, -13);
  const days: string[] = [];
  const addP = (s: Date, n: number) => { for (let i = 0; i < n; i++) days.push(iso(addDays(s, i))); };
  addP(addDays(start, -86), 5); addP(addDays(start, -58), 6); addP(addDays(start, -29), 5); addP(start, 5);
  return {
    name: 'Amina', parcours, onboarded: true, ageBand: "adult", consentSensitive: true, privacyAck: true, remindersAsked: true, seeded: true,
    periodDays: days, flow: { [iso(start)]: 'moyen', [iso(addDays(start, 1))]: 'abondant' },
    journal: {
      [iso(addDays(t, -3))]: { mood: 'Calme', energy: 'Faible', symptoms: ['Fatigue'], note: '' },
      [iso(t)]: { mood: 'Calme', energy: 'Moyenne', symptoms: ['Fatigue', 'Maux de tête'], note: 'Journée tranquille.' },
    },
    favorites: ['recette-amarante', 'article-fer-feuilles'],
    pregnancy: parcours === 'grossesse' ? { method: 'ddr', date: iso(addDays(t, -7 * 20 - 3)), convention: 'SA', countdown: true, history: [] } : null,
    pp: parcours === 'postpartum' ? { birthDate: iso(addDays(t, -30)), mode: 'basse', feeding: 'oui', hiddenAxes: [] } : null,
    perte: parcours === 'perte' ? { formulation: 'Ma grossesse s\'est terminée', date: iso(addDays(t, -5)), hide: true, stopReminders: true, keep: 'archive', souvenirOn: false, hiddenThemes: [] } : null,
    rdvs: [{ id: 'r1', type: 'Consultation prénatale', title: 'Visite prénatale 3', date: iso(addDays(t, 12)), time: '09:30', place: 'Centre de santé de Biyem-Assi', note: '', remind: true }],
    questions: [{ id: 'q1', text: 'Faut-il adapter mon alimentation en fer ?', done: false }, { id: 'q2', text: 'Quels examens avant la prochaine visite ?', done: false }],
    measures: [], cpn: ['cpn1'], bag: ['carnet'], pantry: ['Feuilles de manioc'],
    devices: [{ id: 'd1', name: 'Ce téléphone', current: true, last: "Aujourd'hui" }],
  };
}

let state: AppState = blank();
let hydrated = false;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
const persist = () => {
  clearTimeout(timer);
  timer = setTimeout(() => { AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}); }, 120);
};
const emit = () => listeners.forEach((l) => l());
export const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export async function hydrate() {
  if (hydrated) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) state = { ...blank(), ...JSON.parse(raw) };
  } catch { /* stockage indisponible : on démarre à vide */ }
  // le verrou s'applique à chaque lancement
  state = { ...state, locked: state.pinEnabled };
  hydrated = true;
  emit();
}
export const getState = () => state;
export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  persist(); emit();
}
export function resetAll() {
  state = blank();
  AsyncStorage.removeItem(KEY).catch(() => {});
  emit();
}
export function loadDemo(p: Parcours = 'cycle') { state = { ...blank(), ...demoState(p) } as AppState; persist(); emit(); }
export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => sel(state));
}
export const useApp = () => useStore((s) => s);
export const toggleIn = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
export function switchParcours(to: Parcours, extra: Partial<AppState> = {}) {
  setState((s) => ({ parcours: to, parcoursHistory: [...s.parcoursHistory, { id: uid(), from: s.parcours, to, date: iso(today()) }], ...extra }));
}
if (typeof globalThis !== 'undefined') (globalThis as unknown as { __kiva?: unknown }).__kiva = { setState, getState, resetAll, loadDemo };
