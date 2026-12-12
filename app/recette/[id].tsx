import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FavButton, ShareSheet } from '@/components/content';
import { Banner, Btn, Card, Chip, Chips, Group, IconBtn, Row, Screen, T, Tag, useToast } from '@/components/ui';
import { recipeById } from '@/lib/content';
import { setState, uid, useApp } from '@/lib/store';
import { S } from '@/theme';

const fmt = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');
/** B-04 — Détail d'une recette. */
export default function Recette() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rc = recipeById(id);
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [sh, setSh] = useState(false);
  if (!rc) return <Screen title="Recette introuvable" backTo="/explorer"><Banner icon="info-outline" text="Cette recette n'est pas disponible." /></Screen>;
  const k = app.servings / rc.baseServings;
  const addAll = () => {
    const have = new Set(app.shopping.map((x) => x.text));
    const items = rc.ingredients.map((i) => `${i.name} — ${fmt(i.qty * k)} ${i.unit}`).filter((t) => !have.has(t)).map((text) => ({ id: uid(), text, done: false }));
    setState({ shopping: [...app.shopping, ...items] });
    toast.show(items.length ? 'Ingrédients ajoutés à la liste de courses.' : 'Déjà dans la liste de courses.');
  };
  return (
    <Screen title={rc.title} subtitle={`${rc.minutes} min • pour ${app.servings} personnes`} backTo="/explorer" right={<View style={{ flexDirection: 'row', gap: S.sm }}><FavButton id={`recette-${rc.id}`} /><IconBtn name="share" label="Partager" onPress={() => setSh(true)} /></View>}>
      <View style={{ flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' }}>{rc.tags.map((t) => <Tag key={t.label} label={t.label} tone={t.tone} />)}</View>
      {rc.note ? <Banner icon="warning-amber" tone="warn" text={rc.note} /> : null}
      <View style={{ gap: S.sm }}><T v="labelMd">Nombre de personnes</T><Chips>{[2, 4, 6].map((n) => <Chip key={n} label={`${n} pers.`} on={app.servings === n} onPress={() => setState({ servings: n })} />)}</Chips></View>
      <View style={{ gap: S.sm }}>
        <T v="h2">Ingrédients</T>
        <Group>{rc.ingredients.map((i, idx) => <Row key={i.name} title={i.name} sub={`${fmt(i.qty * k)} ${i.unit}`} right={i.pantry && app.pantry.includes(i.pantry) ? <Tag label="J'en ai" tone="sage" /> : undefined} last={idx === rc.ingredients.length - 1} />)}</Group>
        <Btn label="Ajouter à ma liste de courses" kind="secondary" icon="add-shopping-cart" onPress={addAll} />
      </View>
      <View style={{ gap: S.sm }}><T v="h2">Préparation</T>{rc.steps.map((s, i) => <Card key={i}><T v="title">{i + 1}. {s.title}</T><T v="body">{s.body}</T></Card>)}</View>
      <Btn label="Lancer le mode cuisine" icon="play-arrow" onPress={() => r.push(`/recette/cuisine/${rc.id}` as never)} />
      <T v="small">{rc.review}. Contenu de démonstration : à valider par l'équipe nutrition.</T>
      <ShareSheet open={sh} onClose={() => setSh(false)} title={rc.title} path={`/recette/${rc.id}`} />
    </Screen>
  );
}
