import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import nacl from 'tweetnacl';
import { apiConfigured, catalogGet } from './api';
import { ARTICLES, Article } from './content';
import { ALERTS, RESOURCES } from './health';

const KEY = 'kiva.catalog.v2';
const PIN = 'kiva.catalog.key';
interface Config { minAppVersion: string; flags: Record<string, boolean>; params: Record<string, unknown>; announcements: { id: string; title: string; body: string }[] }
interface Cache { version: string; articles: Partial<Article>[]; resources: typeof RESOURCES; alerts: typeof ALERTS; config: Config }
export let remoteConfig: Config = { minAppVersion: '0.0.0', flags: {}, params: {}, announcements: [] };
const listeners = new Set<() => void>();
export const onRemoteConfig = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** JSON canonique (clés triées), identique à celui du serveur : sert de message signé. */
export const canonical = (v: unknown): string => Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canonical((v as Record<string, unknown>)[k])).join(',')}}` : JSON.stringify(v);
const b64u = (s: string) => { const b = s.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4)); return Uint8Array.from(bin, (c) => c.charCodeAt(0)); };
const utf8 = (s: string) => new TextEncoder().encode(s);
/** Vérifie la signature Ed25519 du manifeste (SYN-008). `publicKey` : SPKI DER en base64url ; la clé brute en occupe les 32 derniers octets. */
export function verifyManifest(manifest: unknown, signature: string, publicKey: string): boolean {
  try { const der = b64u(publicKey); return nacl.sign.detached.verify(utf8(canonical(manifest)), b64u(signature), der.slice(der.length - 32)); } catch { return false; }
}
/** Compare deux versions « x.y.z ». */
export const versionLt = (a: string, b: string) => { const p = (v: string) => v.split('.').map((n) => parseInt(n, 10) || 0); const x = p(a), y = p(b); for (let i = 0; i < 3; i++) { if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0); } return false; };
export const updateRequired = () => versionLt(String(Constants.expoConfig?.version ?? '0.0.0'), remoteConfig.minAppVersion);

/** Applique le catalogue. Un contenu retiré côté serveur disparaît ici aussi (retrait express). Les signes d'alerte et les numéros ne sont jamais vidés. */
function apply(c: Cache, hadItems: boolean) {
  const mapped = c.articles.map((r) => ({ minutes: 3, tips: [], ask: [], frequent: '', consult: '', summary: '', ...r, reviewer: r.reviewer ?? undefined, sources: r.sources ?? undefined } as Article));
  if (mapped.length || hadItems) ARTICLES.splice(0, ARTICLES.length, ...mapped);
  if (c.resources.length) RESOURCES.splice(0, RESOURCES.length, ...c.resources);
  if (c.alerts.length) ALERTS.splice(0, ALERTS.length, ...c.alerts);
  remoteConfig = c.config; listeners.forEach((l) => l());
}
export async function loadCachedContent() { try { const raw = await AsyncStorage.getItem(KEY); if (raw) apply(JSON.parse(raw), true); } catch { /* cache illisible */ } }

export async function refreshContent() {
  if (!apiConfigured()) return;
  try {
    // clé de signature : mémorisée à la première utilisation ; un changement de clé est refusé (le contenu embarqué reste en place)
    const { publicKey } = await catalogGet('/key') as { publicKey: string };
    const pinned = await AsyncStorage.getItem(PIN);
    if (pinned && pinned !== publicKey) return;
    const { manifest, signature } = await catalogGet('/manifest') as { manifest: { version: string; items: { id: string; version: number }[]; config: Config }; signature: string };
    if (!verifyManifest(manifest, signature, publicKey)) return; // manifeste non authentique : on ignore tout
    if (!pinned) await AsyncStorage.setItem(PIN, publicKey);
    const cached = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Cache | null;
    if (cached?.version === manifest.version) { remoteConfig = manifest.config; listeners.forEach((l) => l()); return; }
    const listed = new Map(manifest.items.map((i) => [i.id, i.version]));
    const articles: Partial<Article>[] = []; let cursor: string | null = null;
    do { const page = await catalogGet(`/items?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`) as { items: (Partial<Article> & { id: string; version: number })[]; nextCursor: string | null };
      for (const a of page.items) if (listed.get(a.id) === a.version) articles.push(a); // seul ce que le manifeste signé annonce est accepté
      cursor = page.nextCursor; } while (cursor);
    const resources = (await catalogGet('/resources') as { verified: string | null }[]).map((r) => ({ ...r, verified: r.verified ?? 'à vérifier' })) as unknown as typeof RESOURCES;
    const alerts = await catalogGet('/alerts') as typeof ALERTS;
    const next: Cache = { version: manifest.version, articles, resources, alerts, config: manifest.config };
    apply(next, !!cached?.articles.length); await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* hors ligne : on garde ce qui est embarqué */ }
}

/** Annonces de service et mise à jour requise (sans ciblage : tout le monde voit la même chose). */
export function useRemoteNotice() {
  const [, bump] = useState(0);
  useEffect(() => onRemoteConfig(() => bump((x) => x + 1)), []);
  return { update: updateRequired(), announcement: remoteConfig.announcements[0] ?? null };
}
