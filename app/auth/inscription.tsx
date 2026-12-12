import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Banner, Btn, Field, Screen, T } from '@/components/ui';
import { apiRequestCode } from '@/lib/services';
import { setPendingPassword } from '@/lib/api';

/** E-12 — Inscription (email ou téléphone). Seule étape qui dépend du réseau (ONB : saisie conservée en cas d'échec). */
export default function Inscription() {
  const { onb } = useLocalSearchParams<{ onb?: string }>();
  const r = useRouter();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (pw.length < 8) { setErr('Le mot de passe doit contenir au moins 8 caractères.'); return; }
    setBusy(true); const res = await apiRequestCode(id.trim(), 'signup'); setBusy(false);
    if (!res.ok) { setErr(res.error); return; }
    setPendingPassword(pw);
    r.push(`/auth/code?id=${encodeURIComponent(res.identifier)}${onb ? '&onb=1' : ''}` as never);
  };
  return (
    <Screen title="Créer un compte" subtitle="Pour sauvegarder et changer de téléphone" footer={<><Btn label={busy ? 'Envoi…' : 'Recevoir un code'} disabled={busy || !id || !pw} onPress={go} /><Btn label="Continuer sans compte" kind="ghost" onPress={() => r.replace((onb ? '/verrou/creer?onb=1' : '/profil') as never)} /></>}>
      <Field label="Email ou numéro de téléphone" value={id} onChangeText={(t) => { setId(t); setErr(null); }} keyboardType="email-address" placeholder="vous@exemple.com ou +237…" />
      <Field label="Mot de passe" value={pw} onChangeText={(t) => { setPw(t); setErr(null); }} secure hint="Au moins 8 caractères." error={err} />
      <Banner icon="info-outline" text="Votre compte ne contient aucune donnée de santé par défaut. Vous choisirez ensuite ce qui est sauvegardé." />
      <T v="small">En créant un compte, vous acceptez la politique de confidentialité.</T>
    </Screen>
  );
}
