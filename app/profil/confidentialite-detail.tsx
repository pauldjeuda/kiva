import React from 'react';
import { Banner, Card, Screen, T } from '@/components/ui';

const SECTIONS: [string, string][] = [
  ['Ce que nous collectons', 'Les informations que vous saisissez (cycle, journal, grossesse, rendez-vous) sont enregistrées sur votre téléphone. Aucune donnée de santé n\'est envoyée sans votre accord explicite.'],
  ['À quoi elles servent', 'À calculer vos estimations, adapter les contenus et envoyer les rappels que vous avez activés.'],
  ['Ce que nous ne faisons pas', 'Pas de revente, pas de publicité ciblée, pas de partage avec des tiers.'],
  ['Vos droits', 'Exporter vos données, les corriger, les supprimer à tout moment depuis Profil.'],
  ['Mineures', 'Pour les moins de 18 ans, seul le suivi du cycle et les contenus sont proposés, sans compte.'],
];
/** R-05 — Politique de confidentialité en langage simple. */
export default function ConfDetail() {
  return (
    <Screen title="Politique de confidentialité" subtitle="En langage simple" backTo="/profil/confidentialite">
      {SECTIONS.map(([t, d]) => <Card key={t}><T v="title">{t}</T><T v="body">{d}</T></Card>)}
      <Banner tone="warn" icon="gavel" text="Version de démonstration : le texte juridique définitif doit être validé avant publication." />
    </Screen>
  );
}
