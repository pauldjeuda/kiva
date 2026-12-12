import { Platform, Linking, Share, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as LocalAuth from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { AppState, getState, setState } from './store';
import { addDays, cycleInfo, parseIso, iso, today } from './cycle';

const isWeb = Platform.OS === 'web';

/* ---------- Rappels locaux (jamais de mot sensible : libellés neutres, cahier 2.13) ---------- */
if (!isWeb) {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }) });
}
export async function askNotifPermission(): Promise<boolean> {
  if (isWeb) return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    const r = await Notifications.requestPermissionsAsync();
    return r.granted;
  } catch { return false; }
}
export async function notifGranted(): Promise<boolean> {
  if (isWeb) return false;
  try { return (await Notifications.getPermissionsAsync()).granted; } catch { return false; }
}
const hm = (t?: string) => { const [h, m] = (t ?? '20:00').split(':').map(Number); return { hour: h, minute: m }; };
/** Reprogramme tous les rappels selon l'état courant. Ne programme rien sans choix explicite (ONB-011). */
export async function rescheduleReminders(s: AppState = getState()) {
  if (isWeb) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!(await notifGranted())) return;
    const pregOff = s.parcours === 'perte' && s.perte?.stopReminders;
    if (s.notif.journal.on) {
      await Notifications.scheduleNotificationAsync({ content: { title: 'KIVA', body: s.discreet ? "C'est l'heure de votre note du soir." : "C'est l'heure de votre note du soir." }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...hm(s.notif.journal.time) } });
    }
    if (s.notif.regles.on && s.parcours !== 'grossesse' && !s.cycleSettings.paused) {
      const info = cycleInfo(s.periodDays);
      if (info.nextStart) {
        const d = addDays(info.nextStart, -1); d.setHours(9, 0, 0, 0);
        if (d.getTime() > Date.now()) await Notifications.scheduleNotificationAsync({ content: { title: 'KIVA', body: 'Un rappel pour demain dans votre agenda.' }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d } });
      }
    }
    if (s.notif.rdv.on && !pregOff) {
      for (const r of s.rdvs.filter((x) => x.remind && !x.done)) {
        const d = parseIso(r.date); const [h, m] = r.time.split(':').map(Number); d.setHours(h, m, 0, 0);
        const when = s.notif.rdv.lead === '2h' ? new Date(d.getTime() - 2 * 3600e3) : s.notif.rdv.lead === 'jour' ? new Date(new Date(d).setHours(7, 0, 0, 0)) : new Date(new Date(addDays(d, -1)).setHours(19, 0, 0, 0));
        if (when.getTime() > Date.now()) await Notifications.scheduleNotificationAsync({ content: { title: 'KIVA', body: 'Vous avez un rendez-vous à venir.' }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when } });
      }
    }
  } catch { /* les rappels sont un confort : on n'interrompt jamais l'app */ }
}

/* ---------- Verrou : code + biométrie ---------- */
const SALT = 'kiva.pin.v1';
export async function hashPin(pin: string) { return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, SALT + pin); }
export async function storePin(pin: string) {
  const h = await hashPin(pin);
  if (!isWeb) { try { await SecureStore.setItemAsync('kiva.pin', h); } catch { /* repli sur le stockage applicatif */ } }
  setState({ pin: h, pinEnabled: true, locked: false });
}
export async function checkPin(pin: string) { return (await hashPin(pin)) === getState().pin; }
export async function biometricAvailable() {
  if (isWeb) return false;
  try { return (await LocalAuth.hasHardwareAsync()) && (await LocalAuth.isEnrolledAsync()); } catch { return false; }
}
export async function biometricAuth(): Promise<boolean> {
  try { return (await LocalAuth.authenticateAsync({ promptMessage: 'Déverrouiller', cancelLabel: 'Utiliser le code' })).success; } catch { return false; }
}

/* ---------- Appel, partage, copie ---------- */
export const call = (n: string) => Linking.openURL(`tel:${n.replace(/\s/g, '')}`).catch(() => Alert.alert('Appel impossible', `Composez le ${n} depuis votre téléphone.`));
export async function share(message: string) { try { await Share.share({ message }); } catch { /* annulé */ } }
export const copy = (t: string) => Clipboard.setStringAsync(t);

/* ---------- Rapport pour le médecin (PDF) & export (JSON) ---------- */
export function reportHtml(s: AppState, o: { cycles: boolean; journal: boolean; preg: boolean; questions: boolean; rdv: boolean }) {
  const info = cycleInfo(s.periodDays);
  const li = (a: string[]) => a.map((x) => `<li>${x}</li>`).join('') || '<li>—</li>';
  const j = Object.entries(s.journal).sort().slice(-14).map(([d, e]) => `${d} : ${[e.mood, e.energy && `énergie ${e.energy}`, ...(e.symptoms ?? [])].filter(Boolean).join(', ')}`);
  return `<html><body style="font-family:sans-serif;padding:24px;color:#11183D"><h1>Résumé pour mon professionnel de santé</h1><p>Document généré par KIVA le ${new Date().toLocaleDateString('fr-FR')}. Les estimations ne sont pas un diagnostic.</p>
  ${o.cycles ? `<h2>Cycle</h2><p>Dernières règles : ${info.lastStart ? iso(info.lastStart) : 'non renseigné'} • Durée moyenne estimée du cycle : ${info.hasData ? info.cycleLength + ' jours' : 'non renseigné'}</p>` : ''}
  ${o.journal ? `<h2>Journal récent</h2><ul>${li(j)}</ul>` : ''}
  ${o.preg && s.pregnancy ? `<h2>Grossesse</h2><p>Date de référence : ${s.pregnancy.date} (${s.pregnancy.method})</p>` : ''}
  ${o.rdv ? `<h2>Rendez-vous</h2><ul>${li(s.rdvs.map((r) => `${r.date} ${r.time} — ${r.title}`))}</ul>` : ''}
  ${o.questions ? `<h2>Mes questions</h2><ul>${li(s.questions.filter((q) => !q.done).map((q) => q.text))}</ul>` : ''}</body></html>`;
}
export async function exportReportPdf(html: string) {
  if (isWeb) { await Print.printAsync({ html }); return; }
  const f = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', dialogTitle: 'Résumé pour mon médecin' });
}
export async function exportJson(s: AppState) {
  const clean = { ...s, pin: null };
  await share(JSON.stringify(clean, null, 2));
}

/* ---------- Backend (point d'intégration unique) ---------- */
export type AuthResult = { ok: true; identifier: string } | { ok: false; error: string };
// BACKEND: remplacer par les appels API (voir README). Ici : simulation locale clairement identifiée.
export async function apiRequestCode(identifier: string): Promise<AuthResult> {
  await new Promise((r) => setTimeout(r, 500));
  return /^\S+@\S+\.\S+$/.test(identifier) || /^\+?\d[\d\s]{7,}$/.test(identifier) ? { ok: true, identifier } : { ok: false, error: 'Entrez un email ou un numéro de téléphone valide.' };
}
export async function apiVerifyCode(code: string): Promise<boolean> { await new Promise((r) => setTimeout(r, 400)); return code === '123456'; } // code de démonstration
export async function apiSignIn(identifier: string, password: string): Promise<AuthResult> {
  await new Promise((r) => setTimeout(r, 500));
  return password.length >= 8 ? { ok: true, identifier } : { ok: false, error: 'Identifiants incorrects. Vérifiez et réessayez.' };
}
export async function apiMigrate(): Promise<boolean> { await new Promise((r) => setTimeout(r, 600)); return true; }
export const nowIso = () => iso(today());
