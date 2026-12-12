import React, { useState } from 'react';
import { Banner, Btn, Field, Screen, useToast } from '@/components/ui';
import { setState, useApp } from '@/lib/store';
import { useRouter } from 'expo-router';

/** U-05 — Personne de confiance (préenregistrée, stockée uniquement sur l'appareil). */
export default function Confiance() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [name, setName] = useState(app.trusted?.name ?? '');
  const [phone, setPhone] = useState(app.trusted?.phone ?? '');
  const ok = name.trim().length > 0 && /^\+?[\d\s]{6,}$/.test(phone.trim());
  return (
    <Screen title="Personne de confiance" subtitle="Quelqu'un à appeler en un geste" backTo="/alerte/detresse" footer={<>
      <Btn label="Enregistrer" disabled={!ok} onPress={() => { setState({ trusted: { name: name.trim(), phone: phone.trim() } }); toast.show('Personne de confiance enregistrée sur cet appareil.'); r.back(); }} />
      {app.trusted ? <Btn label="Retirer" kind="ghost" onPress={() => { setState({ trusted: null }); toast.show('Contact retiré.'); r.back(); }} /> : null}</>}>
      <Field label="Prénom ou surnom" value={name} onChangeText={setName} placeholder="Une amie, ma sœur…" />
      <Field label="Numéro de téléphone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+237 …" error={phone && !ok ? 'Entrez un numéro valide.' : null} />
      <Banner icon="lock-outline" text="Ce contact reste sur votre téléphone. Cette personne n'est jamais prévenue par l'application." />
    </Screen>
  );
}
