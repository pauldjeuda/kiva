import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Banner, Btn, Field, Screen } from '@/components/ui';
import { apiSignIn } from '@/lib/services';
import { getState, setState } from '@/lib/store';
import * as api from '@/lib/api';

/** E-14 — Connexion. */
export default function Connexion() {
  const { onb } = useLocalSearchParams<{ onb?: string }>();
  const r = useRouter();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const finish = async (identifier: string) => {
    setState({ account: { mode: 'account', identifier, verified: true, syncPending: false }, sessionExpired: false });
    if (api.apiConfigured() && (await api.hasRemoteData())) {
      const s = getState(); const local = s.periodDays.length > 0 || Object.keys(s.journal).length > 0 || !!s.pregnancy || s.rdvs.length > 0;
      setState({ consents: { ...s.consents, sync: true } });
      if (local) setState({ conflict: true }); else await api.pullNow();
    }
    if (onb) r.replace('/verrou/creer?onb=1' as never); else r.replace('/profil' as never);
  };
  const go = async () => {
    setBusy(true); const res = await apiSignIn(id.trim(), pw); setBusy(false);
    if (!res.ok) { setErr(res.error); return; }
    if (res.pendingDeletion !== undefined) { setPending(res.pendingDeletion || 'bientôt'); return; }
    await finish(res.identifier);
  };
  const cancel = async () => { setBusy(true); const x = await api.cancelDeletion(); setBusy(false); if (!x.ok) { setErr(x.error); return; } setPending(null); await finish(id.trim()); };
  return (
    <Screen title="Connexion" subtitle="Retrouvez votre suivi" footer={<><Btn label={busy ? 'Connexion…' : 'Se connecter'} disabled={busy || !id || !pw} onPress={go} /><Btn label="Mot de passe oublié" kind="ghost" onPress={() => r.push('/auth/recuperation' as never)} /></>}>
      <Field label="Email ou numéro de téléphone" value={id} onChangeText={(t) => { setId(t); setErr(null); }} keyboardType="email-address" />
      <Field label="Mot de passe" value={pw} onChangeText={(t) => { setPw(t); setErr(null); }} secure error={err} />
      {pending ? <><Banner tone="warn" icon="warning-amber" text="La suppression de ce compte est programmée. Vous pouvez encore l'annuler." /><Btn label="Annuler la suppression" disabled={busy} onPress={cancel} /><Btn label="Me déconnecter" kind="ghost" onPress={async () => { await api.logout(); setPending(null); }} /></> : null}
    </Screen>
  );
}
