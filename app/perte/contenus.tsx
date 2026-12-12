import React, { useState } from 'react';
import { Banner, Card, Group, Row, Screen, T } from '@/components/ui';
import { PERTE_THEMES } from '@/lib/health';
import { useApp } from '@/lib/store';

/** L-03 — Contenus de soutien, un thème à la fois, ton sobre. */
export default function Contenus() {
  const app = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const themes = PERTE_THEMES.filter((t) => !app.perte?.hiddenThemes.includes(t.id));
  const cur = themes.find((t) => t.id === open);
  return (
    <Screen title={cur ? cur.title : 'Ce qui peut aider'} subtitle={cur ? cur.intro : 'Au rythme que vous choisissez'} backTo={cur ? undefined : '/parcours'} bandTone="#E9E6F0">
      {cur ? (
        <>
          <Card>{cur.points.map((p) => <T key={p} v="body">• {p}</T>)}</Card>
          <Banner tone="warn" icon="info-outline" text={cur.caution} />
          <Row title="Retour aux thèmes" icon="arrow-back" onPress={() => setOpen(null)} last />
        </>
      ) : <Group>{themes.map((t, i) => <Row key={t.id} icon={t.icon as never} title={t.title} sub={t.intro} onPress={() => setOpen(t.id)} last={i === themes.length - 1} />)}</Group>}
    </Screen>
  );
}
