import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Field, Screen, useToast } from '@/components/ui';
import { apiRecover, apiRequestCode } from '@/lib/services';

/** E-15 — Récupération de compte : code reçu, puis nouveau mot de passe. */
export default function Recuperation() {
  const toast = useToast();
  const r = useRouter();
  const [id, setId] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async () => { setBusy(true); const res = await apiRequestCode(id.trim(), 'recover'); setBusy(false); if (!res.ok) { setErr(res.error); return; } setSent(true); toast.show('Si un compte existe, un code vient d\'être envoyé.'); };
  const reset = async () => {
    if (pw.length < 8) { setErr('Le mot de passe doit contenir au moins 8 caractères.'); return; }
    setBusy(true); const res = await apiRecover(id.trim(), code.trim(), pw); setBusy(false);
    if (!res.ok) { setErr(res.error); return; }
    toast.show('Mot de passe modifié. Connectez-vous.'); r.replace('/auth/connexion' as never);
  };
  return (
    <Screen title="Récupérer mon compte" subtitle={sent ? 'Entrez le code reçu et un nouveau mot de passe' : 'Nous vous envoyons un code'} footer={sent ? <Btn label={busy ? 'Patientez…' : 'Changer le mot de passe'} disabled={busy || code.length < 6 || !pw} onPress={reset} /> : <Btn label={busy ? 'Envoi…' : 'Envoyer le code'} disabled={busy || !id} onPress={send} />}>
      <Field label="Email ou numéro de téléphone" value={id} onChangeText={(t) => { setId(t); setErr(null); }} keyboardType="email-address" error={sent ? undefined : err} />
      {sent ? <>
        <Field label="Code à 6 chiffres" value={code} onChangeText={(t) => { setCode(t); setErr(null); }} keyboardType="numeric" maxLength={6} />
        <Field label="Nouveau mot de passe" value={pw} onChangeText={(t) => { setPw(t); setErr(null); }} secure error={err} hint="Au moins 8 caractères. Vos autres appareils seront déconnectés." />
        <Banner tone="sage" icon="check-circle" text="Si un compte existe, un message vient d'être envoyé. Vérifiez vos messages." />
      </> : null}
      <Banner icon="info-outline" text="Votre code de verrouillage ne peut pas être récupéré : il protège uniquement cet appareil." />
    </Screen>
  );
}
