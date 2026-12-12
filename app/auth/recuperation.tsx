import React, { useState } from 'react';
import { Banner, Btn, Field, Screen, useToast } from '@/components/ui';
import { apiRequestCode } from '@/lib/services';

/** E-15 — Récupération de compte. */
export default function Recuperation() {
  const toast = useToast();
  const [id, setId] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async () => { const r = await apiRequestCode(id.trim()); if (!r.ok) { setErr(r.error); return; } setSent(true); toast.show('Lien de récupération envoyé.'); };
  return (
    <Screen title="Récupérer mon compte" subtitle="Nous vous envoyons un lien de réinitialisation" footer={<Btn label="Envoyer le lien" disabled={!id} onPress={send} />}>
      <Field label="Email ou numéro de téléphone" value={id} onChangeText={(t) => { setId(t); setErr(null); }} keyboardType="email-address" error={err} />
      {sent ? <Banner tone="sage" icon="check-circle" text="Si un compte existe, un message vient d'être envoyé. Vérifiez vos messages." /> : null}
      <Banner icon="info-outline" text="Votre code de verrouillage ne peut pas être récupéré : il protège uniquement cet appareil." />
    </Screen>
  );
}
