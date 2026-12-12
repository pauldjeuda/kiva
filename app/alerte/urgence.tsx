import React from 'react';
import { Btn, Card, Screen, T } from '@/components/ui';
import { QuickExit, ResourceCard, TrustedCall } from '@/components/help';
import { RESOURCES } from '@/lib/health';
import { call } from '@/lib/services';
import { useRouter } from 'expo-router';

/** U-02 — Écran d'urgence : ouvert en deux appuis, sans question préalable. */
export default function Urgence() {
  const r = useRouter();
  return (
    <Screen title="Besoin de soins maintenant" subtitle="Restez calme. Agissez maintenant." tag="Urgence" bandTone="#FDE0DD" right={<QuickExit />}>
      <Btn label="Appeler le 119 (SAMU)" icon="call" kind="danger" onPress={() => call('119')} />
      <Btn label="Appeler le 112" icon="call" kind="danger" onPress={() => call('112')} />
      <Card tone="blush"><T v="title">Allez dans la structure de soins la plus proche.</T><T v="body">Faites-vous accompagner si possible. Prenez votre carnet de santé s'il est à portée de main.</T></Card>
      <TrustedCall />
      {RESOURCES.filter((x) => x.kind === 'structure').map((x) => <ResourceCard key={x.id} res={x} />)}
      <Btn label="Voir les signes d'alerte" kind="secondary" onPress={() => r.push('/alerte' as never)} />
    </Screen>
  );
}
