import React from 'react';
import { Empty, Group, Row, Screen } from '@/components/ui';
import { fmtDateIso } from '@/lib/cycle';
import { PARCOURS_LABEL } from '@/lib/nav';
import { useApp } from '@/lib/store';

/** R-10 — Historique des changements de parcours. */
export default function HistoriqueParcours() {
  const app = useApp();
  const list = [...app.parcoursHistory].reverse();
  return (
    <Screen title="Historique des parcours" backTo="/profil">
      {list.length ? <Group>{list.map((h, i) => <Row key={h.id} title={`${h.from ? PARCOURS_LABEL[h.from] : 'Départ'} → ${PARCOURS_LABEL[h.to]}`} sub={fmtDateIso(h.date)} last={i === list.length - 1} />)}</Group> : <Empty icon="history" title="Aucun changement" text="Vous n'avez pas encore changé de parcours." />}
    </Screen>
  );
}
