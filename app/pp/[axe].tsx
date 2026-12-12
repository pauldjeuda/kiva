import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Banner, Card, Empty, Group, Row, Screen, T } from '@/components/ui';
import { articleById } from '@/lib/content';
import { PP_AXES } from '@/lib/health';

/** P-01…P-07 — Un axe du post-partum. */
export default function Axe() {
  const { axe } = useLocalSearchParams<{ axe: string }>();
  const r = useRouter();
  const a = PP_AXES.find((x) => x.id === axe);
  if (!a) return <Screen title="Contenu introuvable" backTo="/parcours"><Empty title="Ce contenu n'existe pas" action={{ label: 'Retour', onPress: () => r.replace('/parcours' as never) }} /></Screen>;
  const arts = a.articles.map((id) => articleById(id)).filter(Boolean);
  return (
    <Screen title={a.title} subtitle={a.intro} backTo="/parcours">
      <Card tone="sage">{a.points.map((p) => <T key={p} v="body">• {p}</T>)}</Card>
      <Banner tone="warn" icon="warning-amber" text={a.caution} action={{ label: "Signes d'alerte", onPress: () => r.push('/alerte' as never) }} />
      {arts.length ? <Group>{arts.map((x, i) => <Row key={x!.id} title={x!.title} sub={`${x!.minutes} min`} onPress={() => r.push(`/article/${x!.id}` as never)} last={i === arts.length - 1} />)}</Group> : null}
    </Screen>
  );
}
