import React from 'react';
import { Banner, Group, Row, Screen, Switch } from '@/components/ui';
import { SITUATIONS } from '@/lib/health';
import { setState, useApp } from '@/lib/store';

/** C-12 — Situations qui désactivent ou adaptent les estimations de fertilité. */
export default function Situations() {
  const app = useApp();
  const st = app.cycleSettings;
  const tog = (id: string) => setState({ cycleSettings: { ...st, situations: st.situations.includes(id) ? st.situations.filter((x) => x !== id) : [...st.situations, id] } });
  return (
    <Screen title="Situations particulières" subtitle="Pourquoi les estimations changent" backTo="/cycle/reglages">
      <Banner icon="info-outline" text="Dans ces situations, l'ovulation et la fenêtre fertile ne peuvent pas être estimées de façon fiable à partir des règles : elles sont désactivées ou adaptées. Vous pouvez changer cela à tout moment." />
      <Group>{SITUATIONS.map((s, i) => <Row key={s.id} title={s.label} right={<Switch value={st.situations.includes(s.id)} onChange={() => tog(s.id)} label={s.label} />} last={i === SITUATIONS.length - 1} />)}</Group>
    </Screen>
  );
}
