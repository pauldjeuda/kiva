import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiConfigured, fetchContent } from './api';
import { ARTICLES, Article } from './content';
import { ALERTS, RESOURCES } from './health';

const KEY = 'kiva.content.v1';
interface Cache { version: string; articles: Partial<Article>[]; resources: typeof RESOURCES; alerts: typeof ALERTS }

/** Remplace en place les listes embarquées par celles du serveur (seulement si le serveur en renvoie). L'app reste utilisable hors ligne. */
function apply(c: Cache) {
  if (c.articles.length) {
    const byId = new Map(ARTICLES.map((a) => [a.id, a]));
    for (const r of c.articles) { const cur = byId.get(r.id as string); if (cur) Object.assign(cur, r); else ARTICLES.push({ minutes: 3, tips: [], ask: [], frequent: '', consult: '', summary: '', ...r } as Article); }
  }
  if (c.resources.length) { RESOURCES.splice(0, RESOURCES.length, ...c.resources); }
  if (c.alerts.length) { ALERTS.splice(0, ALERTS.length, ...c.alerts); }
}
export async function loadCachedContent() { try { const raw = await AsyncStorage.getItem(KEY); if (raw) apply(JSON.parse(raw)); } catch { /* cache illisible */ } }
export async function refreshContent() {
  if (!apiConfigured()) return;
  try {
    const cached = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Cache | null;
    const c = await fetchContent();
    if (cached?.version === c.manifest.version) return;
    const next: Cache = { version: c.manifest.version, articles: c.articles, resources: c.resources.map((r: { verified: string | null }) => ({ ...r, verified: r.verified ?? "non vérifié" })), alerts: c.alerts };
    apply(next); await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* hors ligne : on garde ce qui est embarqué */ }
}
