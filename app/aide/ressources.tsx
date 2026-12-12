import React from 'react';
import { Banner, Screen } from '@/components/ui';
import { ResourceCard } from '@/components/help';
import { RESOURCES } from '@/lib/health';

/** U-04 — Ressources et numéros, embarqués (date de vérification affichée). */
export default function Ressources() {
  return (
    <Screen title="Ressources et numéros" subtitle="Disponibles hors ligne" backTo="/alerte">
      <Banner icon="warning-amber" tone="warn" text="Numéros de démonstration : chaque numéro doit être vérifié localement avant la mise en production (date de vérification affichée sur chaque fiche)." />
      {RESOURCES.map((x) => <ResourceCard key={x.id} res={x} />)}
    </Screen>
  );
}
