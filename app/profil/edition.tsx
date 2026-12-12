import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Btn, Card, Field, Screen, T, useToast } from '@/components/ui';
import { setState, useApp } from '@/lib/store';

/** R-02 — Mes informations : prénom ou pseudo uniquement. */
export default function Edition() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [name, setName] = useState(app.name);
  return (
    <Screen title="Mes informations" backTo="/profil" footer={<Btn label="Enregistrer" onPress={() => { setState({ name: name.trim() }); toast.show('Enregistré.'); r.back(); }} />}>
      <Field label="Prénom ou pseudo (facultatif)" value={name} onChangeText={setName} maxLength={30} hint="Aucun nom de famille n'est demandé." />
      <Card tone="container"><T v="small">TRANCHE D'ÂGE</T><T v="body">{app.ageBand === 'minor' ? 'Moins de 18 ans' : app.ageBand === 'adult' ? '18 ans ou plus' : 'Non renseignée'}</T></Card>
    </Screen>
  );
}
