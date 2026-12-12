import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Confirm, Screen, T } from '@/components/ui';
import { PARCOURS_LABEL } from '@/lib/nav';
import { Parcours, switchParcours, useApp } from '@/lib/store';

/** R-09 — Changer de parcours : aucune donnée n'est supprimée. */
export default function ChangerParcours() {
  const app = useApp();
  const r = useRouter();
  const [pick, setPick] = useState<Parcours | null>(null);
  const opts: Parcours[] = (app.ageBand === 'minor' ? ['cycle', 'explorer'] : ['cycle', 'conception', 'grossesse', 'postpartum', 'explorer']) as Parcours[];
  return (
    <Screen title="Changer de parcours" subtitle="Vos données sont conservées" backTo="/profil">
      {opts.map((p) => <Card key={p} tone={p === app.parcours ? 'sage' : 'surface'} onPress={() => p !== app.parcours && setPick(p)} label={PARCOURS_LABEL[p]}><T v="title">{PARCOURS_LABEL[p]}{p === app.parcours ? ' (actuel)' : ''}</T></Card>)}
      {app.parcours === 'perte' ? <Banner icon="favorite-border" text="Vous êtes dans un espace de soutien. Vous pouvez en sortir quand vous le souhaitez." /> : null}
      <Confirm open={!!pick} onClose={() => setPick(null)} title={pick ? `Passer à « ${PARCOURS_LABEL[pick]} » ?` : ''} text="Rien n'est supprimé. L'accueil et le 4e onglet s'adaptent." confirmLabel="Changer" onConfirm={() => { if (pick) { switchParcours(pick); r.replace(pick === 'grossesse' && !app.pregnancy ? '/grossesse/datation' : '/accueil' as never); } }} />
    </Screen>
  );
}
