import React from 'react';
import { Btn, Card, Screen, T } from '@/components/ui';
import { QuickExit, ResourceCard, TrustedCall } from '@/components/help';
import { RESOURCES } from '@/lib/health';
import { call } from '@/lib/services';

/** U-03 — Détresse : parler à quelqu'un maintenant, sans question préalable. */
export default function Detresse() {
  return (
    <Screen title="Vous n'êtes pas seule" subtitle="Parler à quelqu'un maintenant" tag="Écoute" right={<QuickExit />}>
      <Card tone="sky"><T v="bodyLg">Ce que vous ressentez compte. Vous pouvez demander de l'aide, tout de suite, à une personne de confiance ou à une ligne d'écoute.</T></Card>
      <TrustedCall />
      <Btn label="Appeler la ligne d'écoute 116" icon="call" onPress={() => call('116')} />
      <Card tone="blush"><T v="title">Si vous pensez à vous faire du mal</T><T v="body">Appelez maintenant les urgences ou rendez-vous dans une structure de soins. Ne restez pas seule.</T><Btn label="Appeler le 119" icon="call" kind="danger" onPress={() => call('119')} /></Card>
      {RESOURCES.filter((x) => x.kind === 'ecoute').map((x) => <ResourceCard key={x.id} res={x} />)}
    </Screen>
  );
}
