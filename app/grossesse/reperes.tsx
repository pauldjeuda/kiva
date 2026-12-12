import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Card, Group, Row, Screen, Switch, T } from '@/components/ui';
import { REPERES } from '@/lib/health';
import { setState, toggleIn, useApp } from '@/lib/store';

/** G-08 — Repères de suivi (calendrier indicatif, à valider localement). */
export default function Reperes() {
  const app = useApp();
  const r = useRouter();
  return (
    <Screen title="Repères du suivi" subtitle="Indicatif, selon les recommandations locales" backTo="/parcours" tag="À valider">
      <Banner icon="info-outline" text="Ces repères ne remplacent pas l'avis de votre professionnel de santé, qui adapte le calendrier à votre situation." />
      <Group>{REPERES.map((x, i) => <Row key={x.id} title={x.title} sub={`${x.sa} — ${x.text}`} right={<Switch value={app.cpn.includes(x.id)} onChange={() => setState({ cpn: toggleIn(app.cpn, x.id) })} label={`${x.title} faite`} />} last={i === REPERES.length - 1} />)}</Group>
      <Card tone="sky" onPress={() => r.push('/rdv/nouveau' as never)} label="Ajouter un rendez-vous"><T v="title">Ajouter un rendez-vous</T></Card>
    </Screen>
  );
}
