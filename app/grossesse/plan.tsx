import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Field, Screen, useToast } from '@/components/ui';
import { setState, useApp } from '@/lib/store';

/** G-10 — Plan de naissance (notes libres, jamais prescriptif). */
export default function Plan() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [p, setP] = useState(app.birthPlan);
  const f = (k: keyof typeof p) => (v: string) => setP({ ...p, [k]: v });
  return (
    <Screen title="Plan de naissance" subtitle="Vos souhaits, à discuter avec l'équipe" backTo="/grossesse/preparation" footer={<Btn label="Enregistrer" onPress={() => { setState({ birthPlan: p }); toast.show('Plan enregistré.'); r.back(); }} />}>
      <Field label="Lieu de naissance prévu" value={p.structure} onChangeText={f('structure')} placeholder="Nom de la structure" />
      <Field label="Personne qui m'accompagne" value={p.person} onChangeText={f('person')} />
      <Field label="Transport prévu" value={p.transport} onChangeText={f('transport')} />
      <Field label="Mes souhaits" value={p.wishes} onChangeText={f('wishes')} multiline />
      <Banner icon="info-outline" text="Un plan de naissance est un point de départ : la sécurité de la mère et du bébé prime." />
    </Screen>
  );
}
