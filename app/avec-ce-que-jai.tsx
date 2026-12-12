import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Chip, Chips, Empty, Screen, T, Tag } from '@/components/ui';
import { PANTRY, RECIPES } from '@/lib/content';
import { setState, toggleIn, useApp } from '@/lib/store';
import { S } from '@/theme';

/** B-07 — Avec ce que j'ai : recettes classées selon les ingrédients disponibles. */
export default function AvecCeQueJai() {
  const app = useApp();
  const r = useRouter();
  const ranked = RECIPES.map((rc) => ({ rc, n: rc.ingredients.filter((i) => i.pantry && app.pantry.includes(i.pantry)).length, total: rc.ingredients.filter((i) => i.pantry).length })).filter((x) => !app.pantry.length || x.n > 0).sort((a, b) => b.n - a.n);
  return (
    <Screen title="Avec ce que j'ai" subtitle="Cochez vos ingrédients" backTo="/explorer">
      <Chips>{PANTRY.map((p) => <Chip key={p} label={p} on={app.pantry.includes(p)} onPress={() => setState({ pantry: toggleIn(app.pantry, p) })} />)}</Chips>
      <View style={{ gap: S.md }}>
        <T v="h2">{app.pantry.length ? 'Recettes possibles' : 'Toutes les recettes'}</T>
        {ranked.length ? ranked.map(({ rc, n, total }) => (
          <Card key={rc.id} onPress={() => r.push(`/recette/${rc.id}` as never)} label={rc.title}>
            <Tag label={app.pantry.length ? `${n}/${total} ingrédients déjà là` : `${rc.minutes} min`} tone="sage" /><T v="title">{rc.title}</T>
          </Card>
        )) : <Empty icon="kitchen" title="Aucune recette ne correspond" text="Essayez avec d'autres ingrédients." />}
      </View>
    </Screen>
  );
}
