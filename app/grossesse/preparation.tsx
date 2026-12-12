import React from 'react';
import { useRouter } from 'expo-router';
import { Group, Progress, Row, Screen, Switch, T } from '@/components/ui';
import { BAG } from '@/lib/health';
import { setState, toggleIn, useApp } from '@/lib/store';

/** G-09 — Préparer la naissance : valise et accès au plan. */
export default function Preparation() {
  const app = useApp();
  const r = useRouter();
  const groups = [...new Set(BAG.map((b) => b.group))];
  return (
    <Screen title="Préparer la naissance" subtitle={`${app.bag.length}/${BAG.length} prêts`} backTo="/parcours">
      <Progress value={app.bag.length / BAG.length} label="Valise prête" />
      <Group><Row icon="assignment" title="Mon plan de naissance" sub="Lieu, accompagnant, transport" onPress={() => r.push('/grossesse/plan' as never)} last /></Group>
      {groups.map((g) => <React.Fragment key={g}><T v="h2">{g}</T><Group>{BAG.filter((b) => b.group === g).map((b, i, a) => <Row key={b.id} title={b.label} right={<Switch value={app.bag.includes(b.id)} onChange={() => setState({ bag: toggleIn(app.bag, b.id) })} label={b.label} />} last={i === a.length - 1} />)}</Group></React.Fragment>)}
    </Screen>
  );
}
