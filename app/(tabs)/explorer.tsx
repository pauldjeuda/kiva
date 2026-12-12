import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArticleCard } from '@/components/content';
import { Card, Chip, Chips, Empty, Group, Icon, Row, Screen, T, Tag } from '@/components/ui';
import { ARTICLES, CATEGORIES, FAV_LABELS, FOODS, RECIPES, favRoute } from '@/lib/content';
import { recommendations } from '@/lib/derive';
import { useApp } from '@/lib/store';
import { C, R, S } from '@/theme';

type Tab = 'contenus' | 'recettes' | 'aliments' | 'favoris';
/** A-07 Explorer — B-01 blog, B-03 recettes, aliments, A-11 favoris. */
export default function Explorer() {
  const app = useApp();
  const r = useRouter();
  const [tab, setTab] = useState<Tab>('contenus');
  const go = (p: string) => r.push(p as never);
  const visible = (cat: string) => !app.hiddenTopics.includes(cat) && !(app.parcours === 'perte' && ['grossesse', 'postpartum', 'conception'].includes(cat)) && !(app.ageBand === 'minor' && ['grossesse', 'postpartum', 'conception'].includes(cat));
  const recos = recommendations(app, 3);
  return (
    <Screen back={false} title="Explorer" subtitle="Contenus, recettes locales et aliments" tag={app.discreet ? undefined : 'Relu par l\'équipe médicale*'}>
      <Pressable accessibilityRole="search" accessibilityLabel="Rechercher" onPress={() => go('/recherche')} style={{ minHeight: 52, borderRadius: R.full, backgroundColor: C.surface, borderWidth: 1, borderColor: C.outlineVariant, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
        <Icon name="search" color={C.outline} /><T v="body" style={{ color: C.outline }}>Rechercher un sujet, un aliment…</T>
      </Pressable>
      <Chips>
        {([['contenus', 'Contenus'], ['recettes', 'Recettes locales'], ['aliments', 'Aliments'], ['favoris', 'Favoris']] as const).map(([k, l]) => <Chip key={k} label={l} on={tab === k} onPress={() => setTab(k)} />)}
      </Chips>

      {tab === 'contenus' ? (<>
        <View style={{ gap: S.md }}>
          <T v="h2">Catégories</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>
            {CATEGORIES.filter((c) => visible(c.id)).map((c) => (
              <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.label} onPress={() => go(`/categorie/${c.id}`)} style={{ width: '48.5%', minHeight: 80, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.outlineVariant, padding: S.md, gap: 6, justifyContent: 'center' }}>
                <Icon name={c.icon as never} color={C.primary} /><T v="labelMd">{c.label}</T>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={{ gap: S.md }}>
          <T v="h2">À la une</T>
          {(recos.length ? recos.map((x) => x.article) : ARTICLES.filter((a) => visible(a.cat)).slice(0, 3)).map((a) => <ArticleCard key={a.id} a={a} />)}
          <Card onPress={() => go('/faq')} label="Questions fréquentes"><View style={{ flexDirection: 'row', gap: S.md, alignItems: 'center' }}><Icon name="help-outline" color={C.primary} /><View style={{ flex: 1 }}><T v="title">Questions fréquentes</T><T v="muted">Vie privée, estimations, compte…</T></View></View></Card>
        </View>
        <T v="small">* Contenus de démonstration : chaque fiche indique son statut de relecture.</T>
      </>) : null}

      {tab === 'recettes' ? (<>
        <Group>
          <Row icon="kitchen" title="Avec ce que j'ai" sub="Recettes selon vos ingrédients" onPress={() => go('/avec-ce-que-jai')} />
          <Row icon="shopping-basket" title="Liste de courses" sub={`${app.shopping.filter((x) => !x.done).length} à acheter`} onPress={() => go('/courses')} last />
        </Group>
        {RECIPES.map((rc) => (
          <Card key={rc.id} onPress={() => go(`/recette/${rc.id}`)} label={rc.title}>
            <View style={{ flexDirection: 'row', gap: S.sm, flexWrap: 'wrap' }}>{rc.tags.map((t) => <Tag key={t.label} label={t.label} tone={t.tone} />)}</View>
            <T v="title">{rc.title}</T><T v="muted">{rc.minutes} min • {rc.baseServings} personnes</T>
          </Card>
        ))}
      </>) : null}

      {tab === 'aliments' ? FOODS.map((f) => (
        <Card key={f.id} onPress={() => go(`/aliment/${f.id}`)} label={f.title}><Tag label={f.badge} tone="sage" /><T v="title">{f.title}</T><T v="muted" numberOfLines={2}>{f.text}</T></Card>
      )) : null}

      {tab === 'favoris' ? (app.favorites.length ? (
        <Group>{app.favorites.map((id, i) => <Row key={id} icon={id.startsWith('recette') ? 'restaurant' : id.startsWith('aliment') ? 'eco' : 'article'} title={FAV_LABELS[id] ?? id} onPress={() => go(favRoute(id))} last={i === app.favorites.length - 1} />)}</Group>
      ) : <Empty icon="favorite-border" title="Pas encore de favoris" text="Appuyez sur le cœur d'un contenu pour le retrouver ici, même sans connexion." />) : null}
    </Screen>
  );
}
