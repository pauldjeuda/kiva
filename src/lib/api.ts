import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { AppState, getState, setState, subscribe } from './store';

/**
 * Client de l'API KIVA (backend/). Sans URL configurée (extra.apiUrl ou EXPO_PUBLIC_API_URL), l'application
 * reste 100 % locale : comptes et sauvegarde sont alors simulés (mode démonstration).
 */
export const API_URL: string = ((process.env.EXPO_PUBLIC_API_URL as string | undefined) ?? (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? '').replace(/\/$/, '');
export const apiConfigured = () => API_URL.length > 0;

export class ApiError extends Error { constructor(public status: number, public code: string, message: string, public data?: Record<string, unknown>) { super(message); } }

interface Tokens { accessToken: string; refreshToken: string }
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

async function raw(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (init.auth && tokens) headers.authorization = `Bearer ${tokens.accessToken}`;
  let res: Response;
  try { res = await fetch(`${API_URL}/v1${path}`, { method: init.method ?? 'GET', headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) }); }
  catch { throw new ApiError(0, 'network', 'Connexion impossible. Vérifiez votre réseau et réessayez.'); }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'error', data?.message ?? 'Une erreur est survenue.', data ?? undefined);
  return data;
}
let refreshing: Promise<void> | null = null;
async function call(path: string, init: { method?: string; body?: unknown; auth?: boolean } = {}) {
  try { return await raw(path, init); }
  catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401 || !init.auth || !tokens) throw e;
    refreshing ??= (async () => { try { const t = await raw('/auth/refresh', { method: 'POST', body: { refreshToken: tokens!.refreshToken } }); await saveTokens({ accessToken: t.accessToken, refreshToken: t.refreshToken }); } finally { refreshing = null; } })();
    try { await refreshing; } catch { await saveTokens(null); setState({ sessionExpired: true }); throw e; }
    return raw(path, init);
  }
}

const deviceName = () => `${Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Téléphone Android' : 'Navigateur'}`;

/* ---------- Comptes ---------- */
export type AuthResult = { ok: true; identifier: string; devCode?: string } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof ApiError ? e.message : 'Une erreur est survenue.' });
let pendingPassword = '';
export const setPendingPassword = (p: string) => { pendingPassword = p; };

export async function requestCode(identifier: string, purpose: 'signup' | 'recover'): Promise<AuthResult> {
  try { const r = await call('/auth/request-code', { method: 'POST', body: { identifier, purpose } }); return { ok: true, identifier, devCode: r.devCode }; } catch (e) { return fail(e); }
}
export async function signup(identifier: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try { const r = await call('/auth/signup', { method: 'POST', body: { identifier, code, password: pendingPassword, device: deviceName() } }); pendingPassword = ''; await saveTokens(r); return { ok: true }; } catch (e) { return fail(e); }
}
export async function login(identifier: string, password: string): Promise<AuthResult> {
  try { const r = await call('/auth/login', { method: 'POST', body: { identifier, password, device: deviceName() } }); await saveTokens(r); return { ok: true, identifier: r.user.identifier }; } catch (e) { return fail(e); }
}
export async function recover(identifier: string, code: string, newPassword: string) {
  try { await call('/auth/recover', { method: 'POST', body: { identifier, code, newPassword } }); return { ok: true as const }; } catch (e) { return fail(e); }
}
export async function logout() { try { await call('/auth/logout', { method: 'POST', auth: true, body: {} }); } catch { /* déjà déconnectée */ } await saveTokens(null); }
export async function deleteAccount(password: string) { try { await call('/me', { method: 'DELETE', auth: true, body: { password } }); await saveTokens(null); return { ok: true as const }; } catch (e) { return fail(e); } }
export async function listDevices(): Promise<{ id: string; name: string; last: string; current: boolean }[]> {
  const r = await call('/me/devices', { auth: true });
  return r.map((d: { id: string; name: string; lastSeen: string; current: boolean }) => ({ id: d.id, name: d.name, last: new Date(d.lastSeen).toLocaleDateString('fr-FR'), current: d.current }));
}
export const revokeDevice = (id: string) => call(`/me/devices/${id}`, { method: 'DELETE', auth: true });
export const pushConsents = (c: Partial<AppState['consents']>) => call('/me', { method: 'PATCH', auth: true, body: { consents: c } });

/* ---------- Sauvegarde (document unique, version optimiste) ---------- */
const VK = 'kiva.syncVersion';
const LOCAL_ONLY: (keyof AppState)[] = ['pin', 'locked', 'sessionExpired', 'conflict', 'devices', 'account', 'onbStep', 'seeded'];
const snapshot = () => { const s = { ...getState() } as Record<string, unknown>; for (const k of LOCAL_ONLY) delete s[k]; return JSON.stringify(s); };
const getVersion = async () => Number((await AsyncStorage.getItem(VK)) ?? 0);
export async function pushNow(force = false): Promise<'ok' | 'conflict' | 'off'> {
  if (!apiConfigured() || !tokens || getState().account.mode !== 'account' || !getState().consents.sync) return 'off';
  try { const r = await call('/sync', { method: 'PUT', auth: true, body: { baseVersion: await getVersion(), blob: snapshot(), force } }); await AsyncStorage.setItem(VK, String(r.version)); setState({ account: { ...getState().account, syncPending: false }, conflict: false }); return 'ok'; }
  catch (e) { if (e instanceof ApiError && e.status === 409) { setState({ conflict: true }); return 'conflict'; } setState({ account: { ...getState().account, syncPending: true } }); return 'off'; }
}
/** Remplace les données de ce téléphone par celles du compte (« Utiliser les données du compte »). */
export async function pullNow(): Promise<boolean> {
  try { const r = await call('/sync', { auth: true }); if (!r.blob) return false; const remote = JSON.parse(r.blob) as Partial<AppState>; const s = getState(); const keep: Partial<AppState> = { pin: s.pin, pinEnabled: s.pinEnabled, account: s.account, devices: s.devices, onbStep: s.onbStep, onboarded: true };
    setState({ ...remote, ...keep, conflict: false }); await AsyncStorage.setItem(VK, String(r.version)); return true; } catch { return false; }
}
export const hasRemoteData = async () => { try { return (await call('/sync', { auth: true })).version > 0; } catch { return false; } };
let timer: ReturnType<typeof setTimeout> | null = null; let started = false;
/** Envoie les changements 5 s après la dernière modification (avec compte et consentement uniquement). */
export function startSync() {
  if (started) return; started = true;
  subscribe(() => { if (!apiConfigured() || getState().account.mode !== 'account' || !getState().consents.sync || getState().conflict) return; if (timer) clearTimeout(timer); timer = setTimeout(() => { pushNow(); }, 5000); });
}

/* ---------- Contenus, retours, mesures ---------- */
export async function fetchContent() { const [manifest, articles, resources, alerts] = await Promise.all([call('/content/manifest'), call('/content/articles'), call('/content/resources'), call('/content/alerts')]); return { manifest, articles, resources, alerts }; }
export const sendReport = (ref: string, reason: string, text: string) => call('/reports', { method: 'POST', auth: true, body: { ref, reason, text } });
export const sendFeedback = (ref: string, helpful: boolean) => call('/feedback', { method: 'POST', body: { ref, helpful } }).catch(() => undefined);
export function track(name: 'app_open' | 'onboarding_done' | 'article_view' | 'search' | 'alert_open' | 'export' | 'parcours_switch', props: Record<string, string> = {}) {
  if (!apiConfigured() || !getState().consents.analytics) return; call('/analytics', { method: 'POST', body: { events: [{ name, props }] } }).catch(() => undefined);
}
