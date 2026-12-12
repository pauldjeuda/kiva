import React from 'react';
import { Banner, Card, Screen, T } from '@/components/ui';
import { QuickExit, ResourceCard, TrustedCall } from '@/components/help';
import { RESOURCES } from '@/lib/health';

/** U-06 — Besoin d'aide (violences, contrainte) : entrée discrète, sortie rapide, aucune trace. */
export default function Violences() {
  return (
    <Screen title="Besoin d'aide" subtitle="Violences, contrainte, peur" tag="Discret" right={<QuickExit />}>
      <Card tone="sky"><T v="bodyLg">Aucune violence n'est acceptable. Vous avez le droit d'être protégée et de demander de l'aide, de façon discrète.</T></Card>
      <Banner icon="visibility-off" text="Cet écran n'enregistre rien. Le bouton « Quitter rapidement » ferme l'application." />
      <TrustedCall />
      {RESOURCES.filter((x) => x.kind !== 'structure').map((x) => <ResourceCard key={x.id} res={x} />)}
      <Card tone="container"><T v="title">Pour vous protéger</T><T v="body">Gardez un numéro d'urgence en mémoire et vos papiers importants à un endroit sûr. Si vous êtes en danger immédiat, appelez le 119 ou le 112.</T></Card>
    </Screen>
  );
}
