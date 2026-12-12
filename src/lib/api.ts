import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { AppState as RNAppState, Platform } from 'react-native';
import { AppState, getState, setState, subscribe } from './store';
import { Entity, NOTE_TYPES, entityKey, fromEntities, splitKey, stable, toEntities } from './entities';

/**
 * Client de l'API KIVA (backend/). Sans URL configurée (extra.apiUrl ou EXPO_PUBLIC_API_URL), l'application
 * reste 100 % locale : comptes et sauvegarde sont alors simulés (mode démonstration).
 */
export const API_URL: string = ((process.env.EXPO_PUBLIC_API_URL as string | undefined) ?? (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? '').replace(/\/$/, '');
export const apiConfigured = () => API_URL.length > 0;

export class ApiError extends Error { constructor(public status: number, public code: string, message: string, public data?: Record<string, unknown>) { super(message); } }

interface Tokens { accessToken: string; refreshToken: string; deviceId?: string }
let tokens: Tokens | null = null;
const TK = 'kiva.tokens';
const isWeb = Platform.OS === 'web';
async function saveTokens(t: Tokens | null) {
  tokens = t;
  try { if (isWeb) { t ? await AsyncStorage.setItem(TK, JSON.stringify(t)) : await AsyncStorage.removeItem(TK); } else { t ? await SecureStore.setItemAsync(TK, JSON.stringify(t)) : await SecureStore.deleteItemAsync(TK); } } catch { /* stockage indisponible */ }
}
export async function loadTokens() {
  try { const raw = isWeb ? await AsyncStorage.getItem(TK) : await SecureStore.getItemAsync(TK); tokens = raw ? JSON.parse(raw) : null; } catch { tokens = null; }
  return !!tokens;
}
export const hasSession = () => !!tokens;

type Init = { method?: string; body?: unknown; auth?: boolean; text?: boolean };
async function raw(path: string, init: Init = {}, prefix = '/v1') {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (init.auth && tokens) headers.authorization = `Bearer ${tokens.accessToken}`;
  let res: Response;
  try { res = await fetch(`${API_URL}${prefix}${path}`, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) }); }
  catch { throw new ApiError(0, 'network', 'Connexion impossible. Vérifiez votre réseau et réessayez.'); }
  if (res.ok && init.text) return res.text();
  const data = res.status === 204 || res.status === 304 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'error', data?.error === 'validation' ? 'Vérifiez les informations saisies.' : data?.message ?? 'Une erreur est survenue.', data ?? undefined);
  return data;
}
let refreshing: Promise<void> | null = null;
async function call(path: string, init: Init = {}) {
  try { return await raw(path, init); }
  catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401 || !init.auth || !tokens) throw e;
    refreshing ??= (async () => { try { const t = await raw('/auth/refresh', { method: 'POST', body: { refreshToken: tokens!.refreshToken } }); await saveTokens({ ...tokens, accessToken: t.accessToken, refreshToken: t.refreshToken }); } finally { refreshing = null; } })();
    try { await refreshing; } catch { await saveTokens(null); setState({ sessionExpired: true }); throw e; }
    return raw(path, init);
  }
}

const device = () => ({ label: Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Téléphone Android' : 'Navigateur', platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web', appVersion: String(Constants.expoConfig?.version ?? '').slice(0, 20) || undefined });

/* ---------- Comptes ---------- */
export type AuthResult = { ok: true; identifier: string; pendingDeletion?: string } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof ApiError ? e.message : 'Une erreur est survenue.' });
let pendingPassword = '';
export const setPendingPassword = (p: string) => { pendingPassword = p; };
const isEmail = (s: string) => s.includes('@');

export async function requestCode(identifier: string, purpose: 'signup' | 'recover' | 'login'): Promise<{ ok: true; identifier: string; devCode?: string } | { ok: false; error: string }> {
  try { const r = await call('/auth/otp/request', { method: 'POST', body: { identifier, purpose: purpose === 'signup' ? 'register' : purpose } }); return { ok: true, identifier, devCode: r.devCode }; } catch (e) { return fail(e); }
}
/** Crée le compte (acceptation des conditions enregistrée avec la version de la notice). */
export async function signup(identifier: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try { const r = await call('/auth/register', { method: 'POST', body: { identifier, code, password: pendingPassword || undefined, ageBand: 'adult', noticeAccepted: true, device: device() } }); pendingPassword = ''; await saveTokens({ accessToken: r.accessToken, refreshToken: r.refreshToken, deviceId: r.deviceId }); lastConsents = consentKey(); return { ok: true }; } catch (e) { return fail(e); }
}
export async function login(identifier: string, password: string): Promise<AuthResult> {
  try {
    let r;
    if (isEmail(identifier)) r = await call('/auth/login', { method: 'POST', body: { identifier, password, device: device(), deviceId: tokens?.deviceId } });
    else if (/^\d{6}$/.test(password)) r = await call('/auth/otp/verify', { method: 'POST', body: { identifier, code: password, device: device(), deviceId: tokens?.deviceId } });
    else { await requestCode(identifier, 'login'); return { ok: false, error: 'Un code à 6 chiffres vient de vous être envoyé. Saisissez-le à la place du mot de passe.' }; }
    await saveTokens({ accessToken: r.accessToken, refreshToken: r.refreshToken, deviceId: r.deviceId });
    await resetMeta();
    if (r.account.status === 'deletion_requested') return { ok: true, identifier, pendingDeletion: r.account.deletionAt ?? '' };
    await loadConsents();
    return { ok: true, identifier };
  } catch (e) { return fail(e); }
}
export async function recover(identifier: string, code: string, newPassword: string) {
  try { await call('/auth/recover', { method: 'POST', body: { identifier, code, newPassword } }); return { ok: true as const }; } catch (e) { return fail(e); }
}
export async function logout() { try { await call('/auth/logout', { method: 'POST', auth: true, body: {} }); } catch { /* déjà déconnectée */ } await saveTokens(null); await resetMeta(); }
/** Suppression : `now` = immédiate et définitive ; `grace` = après 7 jours, annulable en se reconnectant. */
export async function deleteAccount(password: string, mode: 'now' | 'grace' = 'now') {
  try { await call('/me', { method: 'DELETE', auth: true, body: { password: password || undefined, mode } }); await saveTokens(null); await resetMeta(); return { ok: true as const }; } catch (e) { return fail(e); }
}
export async function cancelDeletion() { try { await call('/me/deletion/cancel', { method: 'POST', auth: true, body: {} }); await loadConsents(); return { ok: true as const }; } catch (e) { return fail(e); } }
/** Supprime une catégorie de données sur le compte (cycle, grossesse, notes) et repart de zéro pour la synchronisation. */
export async function eraseRemote(category: 'cycle' | 'grossesse' | 'notes' | 'all-synced') { try { await call(`/me/data/${category}`, { method: 'DELETE', auth: true }); await resetMeta(); } catch { /* sera repris à la prochaine synchronisation */ } }
export async function listDevices(): Promise<{ id: string; name: string; last: string; current: boolean }[]> {
  const r = await call('/me/devices', { auth: true });
  return r.map((d: { id: string; name?: string; label?: string; lastActive?: string; current: boolean }) => ({ id: d.id, name: d.name ?? d.label ?? 'Appareil', last: d.lastActive ? new Date(d.lastActive).toLocaleDateString('fr-FR') : '—', current: d.current }));
}
export const revokeDevice = (id: string) => call(`/me/devices/${id}`, { method: 'DELETE', auth: true });

/* ---------- Consentements (CS-03 sauvegarde, CS-04 notes, CS-05 mesure d'usage) ---------- */
const consentKey = () => { const c = getState().consents; return JSON.stringify([c.sync, !!c.notes, c.analytics]); };
let lastConsents = consentKey();
export async function pushConsents(c: Partial<AppState['consents']>) {
  const cur = getState().consents; const all = { ...cur, ...c };
  await call('/me/consents', { method: 'PUT', auth: true, body: { consents: [{ type: 'CS-03', choice: !!all.sync }, { type: 'CS-04', choice: !!all.notes }, { type: 'CS-05', choice: !!all.analytics }] } });
}
/** Lit les consentements enregistrés sur le compte (après connexion). */
export async function loadConsents() {
  try {
    const r = await call('/me/consents', { auth: true }); const on = (t: string) => !!r.consents.find((x: { type: string; choice: boolean }) => x.type === t)?.choice;
    setState({ consents: { ...getState().consents, sync: on('CS-03'), notes: on('CS-04'), analytics: on('CS-05') } }); lastConsents = consentKey();
  } catch { /* hors ligne */ }
}

/* ---------- Export (confirmation par code, tâche asynchrone, lien à usage unique) ---------- */
export async function exportRequestCode() { try { const r = await call('/me/export/code', { method: 'POST', auth: true, body: {} }); return { ok: true as const, devCode: r.devCode as string | undefined }; } catch (e) { return fail(e); } }
export async function exportStart(code: string) { try { const r = await call('/me/export', { method: 'POST', auth: true, body: { code } }); return { ok: true as const, id: r.id as string }; } catch (e) { return fail(e); } }
/** Attend la fin de la préparation (quelques secondes) puis télécharge le fichier (lien valable une seule fois). */
export async function exportDownload(id: string): Promise<{ ok: true; json: string } | { ok: false; error: string }> {
  try {
    for (let i = 0; i < 20; i++) {
      const s = await call(`/me/export/${id}`, { auth: true });
      if (s.state === 'done' && s.downloadPath) return { ok: true, json: await raw(String(s.downloadPath).replace(/^\/v1/, ''), { text: true }) };
      if (s.state === 'failed') return { ok: false, error: "La préparation de l'export a échoué. Réessayez." };
      await new Promise((r) => setTimeout(r, 1000));
    }
    return { ok: false, error: "L'export prend plus de temps que prévu. Réessayez dans un instant." };
  } catch (e) { return fail(e); }
}

/* ---------- Synchronisation par journal d'opérations ---------- */
interface Meta { cursor: number; versions: Record<string, number>; hashes: Record<string, string>; conflicts: Record<string, { version: number; server: Record<string, unknown> }> }
const MK = 'kiva.sync.v3';
const emptyMeta = (): Meta => ({ cursor: 0, versions: {}, hashes: {}, conflicts: {} });
let meta: Meta | null = null;
async function loadMeta() { if (!meta) { try { meta = JSON.parse((await AsyncStorage.getItem(MK)) ?? 'null') ?? emptyMeta(); } catch { meta = emptyMeta(); } } return meta!; }
const saveMeta = () => AsyncStorage.setItem(MK, JSON.stringify(meta)).catch(() => undefined);
async function resetMeta() { meta = emptyMeta(); await AsyncStorage.removeItem(MK).catch(() => undefined); setState({ conflict: false }); }
let chain: Promise<unknown> = Promise.resolve();
const lock = <T,>(f: () => Promise<T>): Promise<T> => { const r = chain.then(f, f); chain = r.catch(() => undefined); return r; };
const opId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
const syncOn = () => apiConfigured() && !!tokens && getState().account.mode === 'account' && !!getState().consents.sync;
const setPending = (p: boolean) => { if (getState().account.syncPending !== p) setState({ account: { ...getState().account, syncPending: p } }); };

type PushResult = { opId: string; status: string; version?: number; server?: Record<string, unknown>; reason?: string };
/** Envoie les modifications locales. `force` : pour les conflits, garde la version de ce téléphone. */
export function pushNow(force = false): Promise<'ok' | 'conflict' | 'off'> {
  return lock(async () => {
    if (!syncOn()) return 'off';
    const m = await loadMeta(); const s = getState();
    if (force) { for (const [k, c] of Object.entries(m.conflicts)) m.versions[k] = c.version; m.conflicts = {}; }
    const cur = toEntities(s); const notes = !!s.consents.notes;
    const items: { key: string; hash: string | null; op: Record<string, unknown> }[] = [];
    for (const [k, e] of cur) {
      if ((NOTE_TYPES.has(e.type) && !notes) || m.conflicts[k]) continue;
      const h = stable(e.data); if (m.hashes[k] === h) continue;
      items.push({ key: k, hash: h, op: { opId: opId(), type: e.type, id: e.id, op: 'upsert', baseVersion: m.versions[k] ?? 0, data: e.data } });
    }
    for (const k of Object.keys(m.hashes)) if (!cur.has(k) && !m.conflicts[k]) { const { type, id } = splitKey(k); items.push({ key: k, hash: null, op: { opId: opId(), type, id, op: 'delete', baseVersion: m.versions[k] ?? 0 } }); }
    let pending = false;
    try {
      for (let i = 0; i < items.length; i += 100) {
        const chunk = items.slice(i, i + 100);
        const r = await call('/sync/push', { method: 'POST', auth: true, body: { ops: chunk.map((c) => c.op) } }) as { results: PushResult[] };
        for (const res of r.results) {
          const it = chunk.find((c) => c.op.opId === res.opId); if (!it) continue;
          if (res.status === 'rejected') { pending = true; continue; }
          if (res.version !== undefined) m.versions[it.key] = res.version;
          if (res.status === 'conflict') { m.conflicts[it.key] = { version: res.version ?? 0, server: res.server ?? {} }; continue; }
          if (it.hash === null) delete m.hashes[it.key]; else m.hashes[it.key] = it.hash;
        }
      }
    } catch { setPending(true); await saveMeta(); return 'off'; }
    await saveMeta();
    const conflict = Object.keys(m.conflicts).length > 0; setPending(pending); setState({ conflict });
    return conflict ? 'conflict' : 'ok';
  });
}

type Change = { type: string; id: string; version: number; deleted: boolean; data: Record<string, unknown> | null };
/** Récupère les changements des autres appareils. `replace` : remplace les données de ce téléphone par celles du compte. */
async function pull(replace: boolean) {
  const m = await loadMeta(); let more = true;
  let map = replace ? new Map<string, Entity>() : toEntities(getState());
  const touched = new Set<string>();
  while (more) {
    const r = await call(`/sync/pull?cursor=${m.cursor}&limit=200${replace ? '&all=1' : ''}`, { auth: true }) as { changes: Change[]; cursor: number; hasMore: boolean };
    for (const c of r.changes) {
      const k = entityKey(c.type, c.id);
      const local = map.get(k);
      if (!replace && local && m.hashes[k] !== undefined && m.hashes[k] !== stable(local.data)) continue; // modification locale non envoyée : elle sera envoyée d'abord
      m.versions[k] = c.version;
      if (c.deleted || !c.data) { map.delete(k); delete m.hashes[k]; } else { const { _prev, ...data } = c.data as Record<string, unknown>; void _prev; map.set(k, { type: c.type, id: c.id, data }); touched.add(k); }
    }
    m.cursor = r.cursor; more = r.hasMore;
  }
  if (touched.size || replace) {
    setState(fromEntities(map, getState()));
    const now = toEntities(getState()); for (const k of touched) { const e = now.get(k); if (e) m.hashes[k] = stable(e.data); }
    if (replace) for (const [k, e] of now) m.hashes[k] = stable(e.data);
  }
  await saveMeta();
}
export const pullChanges = () => lock(async () => { if (!syncOn()) return false; try { await pull(false); return true; } catch { return false; } });
/** « Utiliser les données du compte » : remplace les données de ce téléphone. */
export function pullNow(): Promise<boolean> {
  return lock(async () => { try { meta = emptyMeta(); await pull(true); setState({ conflict: false }); return true; } catch { return false; } });
}
/** Le compte contient-il déjà des données ? (connexion sur un nouvel appareil) */
export const hasRemoteData = async () => { try { return ((await call('/sync/pull?cursor=0&limit=1&all=1', { auth: true })).changes as unknown[]).length > 0; } catch { return false; } };
export const syncOnce = async () => { if ((await pushNow()) !== 'off') await pullChanges(); };

let timer: ReturnType<typeof setTimeout> | null = null; let started = false;
/** Envoie les changements 5 s après la dernière modification, relit ceux des autres appareils au retour dans l'app, et répercute les consentements. */
export function startSync() {
  if (started) return; started = true;
  subscribe(() => {
    const s = getState(); if (!apiConfigured() || s.account.mode !== 'account' || !tokens) return;
    if (consentKey() !== lastConsents) { const prev = JSON.parse(lastConsents) as [boolean, boolean, boolean]; lastConsents = consentKey(); void applyConsentChange(prev); }
    if (!s.consents.sync || s.conflict) return;
    if (timer) clearTimeout(timer); timer = setTimeout(() => { void syncOnce(); }, 5000);
  });
  RNAppState.addEventListener('change', (st) => { if (st === 'active' && syncOn()) void syncOnce(); });
  setTimeout(() => { if (syncOn()) void syncOnce(); }, 2000);
}
async function applyConsentChange(prev: [boolean, boolean, boolean]) {
  try {
    await pushConsents({});
    // le retrait efface côté serveur (SEC-033) : on repart de zéro localement pour que la réactivation renvoie tout
    if (prev[0] && !getState().consents.sync) await resetMeta();
    else if (prev[1] && !getState().consents.notes) { const m = await loadMeta(); for (const k of Object.keys(m.hashes)) if (NOTE_TYPES.has(splitKey(k).type)) { delete m.hashes[k]; delete m.versions[k]; } await saveMeta(); }
  } catch { lastConsents = JSON.stringify(prev); }
}

/* ---------- Catalogue, retours, mesures ---------- */
export const catalogGet = (path: string) => call(`/catalog${path}`);
export const sendReport = (ref: string, reason: string, text: string) => call(`/content/${encodeURIComponent(ref)}/report`, { method: 'POST', body: { reason, text } });
export const sendFeedback = (ref: string, helpful: boolean) => call('/feedback', { method: 'POST', body: { ref, helpful } }).catch(() => undefined);
/** Mesure d'usage : événements techniques seulement, jamais de parcours ni de contenu consulté (ANA-001). Uniquement avec consentement. */
export function track(name: 'app_open' | 'onboarding_done' | 'sync_ok' | 'export' | 'search') {
  if (!apiConfigured() || !getState().consents.analytics) return;
  call('/analytics', { method: 'POST', body: { events: [{ name, props: { platform: device().platform, appVersion: device().appVersion } }] } }).catch(() => undefined);
}
