import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FavButton, ShareSheet } from '@/components/content';
import { Banner, Card, IconBtn, Screen, T, Tag } from '@/components/ui';
import { foodById, RECIPES } from '@/lib/content';
import { S } from '@/theme';

/** B-06 — Fiche aliment. */
export default function Aliment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const f = foodById(id);
  const r = useRouter();
  const [sh, setSh] = useState(false);
  if (!f) return <Screen title="Aliment introuvable" backTo="/explorer"><Banner icon="info-outline" text="Cette fiche n'est pas disponible." /></Screen>;
  const rec = RECIPES.filter((x) => x.ingredients.some((i) => i.name.toLowerCase().includes(f.title.split(' ').slice(-1)[0].toLowerCase()) || (i.pantry ?? '').toLowerCase() === f.title.toLowerCase()));
  return (
    <Screen title={f.title} subtitle={f.subtitle} backTo="/explorer" right={<View style={{ flexDirection: 'row', gap: S.sm }}><FavButton id={`aliment-${f.id}`} /><IconBtn name="share" label="Partager" onPress={() => setSh(true)} /></View>}>
      <Tag label={f.badge} tone="sage" />
      <Card><T v="bodyLg">{f.text}</T></Card>
      <Banner icon="edit-note" tone="warn" text="Contenu de démonstration : en attente de relecture par l'équipe nutrition." />
      {rec.length ? <View style={{ gap: S.sm }}><T v="h2">Recettes avec cet aliment</T>{rec.map((x) => <Card key={x.id} onPress={() => r.push(`/recette/${x.id}` as never)}><T v="title">{x.title}</T><T v="muted">{x.minutes} min</T></Card>)}</View> : null}
      <ShareSheet open={sh} onClose={() => setSh(false)} title={f.title} path={`/aliment/${f.id}`} />
    </Screen>
  );
}
