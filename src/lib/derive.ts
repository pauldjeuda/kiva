import { AppState } from './store';
import { addDays, diffDays, fmtDateIso, iso, parseIso, pregnancyWeeks, today } from './cycle';
import { ARTICLES, Article } from './content';
import { PP_PERIODS, trimester } from './health';

export function pregInfo(s: AppState) {
  if (!s.pregnancy) return null;
  const w = pregnancyWeeks(s.pregnancy.date, s.pregnancy.method === 'dpa' ? 'dpa' : 'ddr');
  const sg = s.pregnancy.convention === 'SG';
  const weeks = sg ? Math.max(0, w.saWeeks - 2) : w.saWeeks;
  return { ...w, weeks, unit: sg ? 'SG' : 'SA', trimester: trimester(w.saWeeks), progress: Math.min(1, Math.max(0, w.saWeeks / 40)), overdue: w.daysLeft < 0, daysLeft: w.daysLeft };
}
export function ppInfo(s: AppState) {
  const d = s.pp?.birthDate;
  if (!d) return null;
  const days = Math.max(0, diffDays(today(), parseIso(d)));
  const period = PP_PERIODS.find((p) => days <= p.until) ?? PP_PERIODS[PP_PERIODS.length - 1];
  return { days, weeks: Math.floor(days / 7), period };
}
export function nextRdv(s: AppState) {
  const t = iso(today());
  return [...s.rdvs].filter((r) => r.date >= t && !r.done).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0] ?? null;
}
export const rdvIn = (date: string) => { const n = diffDays(parseIso(date), today()); return n === 0 ? "aujourd'hui" : n === 1 ? 'demain' : `dans ${n} jours`; };

export interface Reco { article: Article; why: string }
/** Recommandations sans inférence de diagnostic ; chaque carte explique pourquoi elle apparaît (A-12). */
export function recommendations(s: AppState, limit = 4): Reco[] {
  if (s.hideFeed) return [];
  const out: Reco[] = [];
  const hidden = new Set(s.hiddenTopics);
  const lostBaby = s.parcours === 'perte';
  for (const a of ARTICLES) {
    if (hidden.has(a.cat)) continue;
    if (a.sensitive && (s.discreet || s.ageBand === 'minor')) continue;
    if (lostBaby && ['grossesse', 'postpartum', 'conception'].includes(a.cat)) continue;
    if (s.ageBand === 'minor' && ['grossesse', 'postpartum', 'conception'].includes(a.cat)) continue;
    const match = a.parcours?.includes(s.parcours);
    if (a.parcours && !match) continue;
    out.push({ article: a, why: match ? `Parce que vous avez choisi le parcours « ${labelOf(s.parcours)} ».` : s.parcours === 'explorer' ? 'Parce que vous explorez les contenus, sans suivi.' : 'Un contenu général, utile à toutes.' });
  }
  return out.slice(0, limit);
}
const labelOf = (p: string) => ({ cycle: 'Suivre mon cycle', conception: 'Conception', grossesse: 'Grossesse', postpartum: 'Après la naissance', perte: 'Mon espace', explorer: 'Explorer' } as Record<string, string>)[p] ?? p;
export { fmtDateIso, addDays };

/** Quelles estimations afficher ? (réglages CYC-024, CYC-051, situations qui les désactivent) */
export function estimatesOn(s: AppState) {
  const st = s.cycleSettings;
  const noCycle = s.parcours === 'grossesse' || st.situations.includes('grossesse') || st.situations.includes('menopause') || st.paused;
  const noFertile = noCycle || !st.showFertility || ['contraception', 'allaitement', 'postpartum'].some((x) => st.situations.includes(x)) || s.parcours === 'postpartum' || s.parcours === 'perte';
  return { period: !noCycle && s.parcours !== 'perte', fertile: !noFertile };
}
