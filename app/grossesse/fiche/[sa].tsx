import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Banner, Btn, Card, Screen, T } from '@/components/ui';
import { WEEK_RANGE, weekFiche } from '@/lib/health';

/** G-03 — Fiche d'une semaine. */
export default function Fiche() {
  const { sa } = useLocalSearchParams<{ sa: string }>();
  const r = useRouter();
  const n = Math.min(WEEK_RANGE.max, Math.max(WEEK_RANGE.min, parseInt(sa ?? '4', 10) || 4));
  const f = weekFiche(n);
  const nav = (d: number) => r.replace(`/grossesse/fiche/${n + d}` as never);
  return (
    <Screen title={`${n} SA`} subtitle={f.brief} backTo="/grossesse/semaines" tag="Repère général">
      <Card tone="sky"><T v="small">LE BÉBÉ</T><T v="body">{f.baby}</T></Card>
      <Card><T v="small">VOTRE CORPS</T><T v="body">{f.body}</T></Card>
      <Card tone="sage"><T v="small">CONSEILS</T><T v="body">{f.tips}</T></Card>
      <Card tone="container"><T v="small">À DEMANDER AU PROFESSIONNEL</T><T v="body">{f.ask}</T></Card>
      <Banner icon="info-outline" text="Repère général : chaque grossesse évolue à son rythme. Brouillon éditorial, à relire par un professionnel." />
      <Btn label="Écrire dans mon journal" kind="secondary" onPress={() => r.push('/grossesse/journal' as never)} />
      {n > WEEK_RANGE.min ? <Btn label="Semaine précédente" kind="ghost" onPress={() => nav(-1)} /> : null}
      {n < WEEK_RANGE.max ? <Btn label="Semaine suivante" kind="ghost" onPress={() => nav(1)} /> : null}
    </Screen>
  );
}
