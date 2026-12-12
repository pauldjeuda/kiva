import React from 'react';
import { Banner, Group, Row, Screen, Switch } from '@/components/ui';
import { HABITS } from '@/lib/health';
import { setState, toggleIn, useApp } from '@/lib/store';

/** K-03 — Habitudes de préparation (aucun score, aucune injonction). */
export default function Habitudes() {
  const app = useApp();
  return (
    <Screen title="Mes habitudes" subtitle="Ce qui vous convient, sans pression" backTo="/parcours">
      <Group>{HABITS.map((h, i) => <Row key={h} title={h} right={<Switch value={app.habits.includes(h)} onChange={() => setState({ habits: toggleIn(app.habits, h) })} label={h} />} last={i === HABITS.length - 1} />)}</Group>
      <Banner icon="medical-services" text="Pour les compléments ou un traitement en cours, demandez l'avis d'un professionnel de santé." />
    </Screen>
  );
}
