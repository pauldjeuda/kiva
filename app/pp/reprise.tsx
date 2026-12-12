import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Screen, T } from '@/components/ui';
import { switchParcours } from '@/lib/store';

/** P-09 — Reprendre le suivi du cycle. */
export default function Reprise() {
  const r = useRouter();
  return (
    <Screen title="Reprendre le suivi du cycle" subtitle="Quand vous le souhaitez" backTo="/parcours" footer={<Btn label="Reprendre le suivi" onPress={() => { switchParcours('cycle'); r.replace('/cycle' as never); }} />}>
      <T v="body">Les premières règles après la naissance peuvent être irrégulières, surtout si vous allaitez. Les estimations restent peu fiables pendant un moment.</T>
      <Banner icon="info-outline" text="Vos données restent conservées. Vous pourrez revenir à l'espace après la naissance en changeant de parcours dans Profil." />
    </Screen>
  );
}
