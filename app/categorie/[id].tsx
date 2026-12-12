import React from 'react';
import { ArticleCard } from '@/components/content';
import { Empty, Screen } from '@/components/ui';
import { articlesOf, CATEGORIES } from '@/lib/content';
import { useLocalSearchParams } from 'expo-router';

/** A-10 — Catégorie. */
export default function Categorie() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = CATEGORIES.find((x) => x.id === id);
  const list = articlesOf(id ?? '');
  return (
    <Screen title={c?.label ?? 'Catégorie'} subtitle={`${list.length} contenu${list.length > 1 ? 's' : ''}`} backTo="/explorer">
      {list.length ? list.map((a) => <ArticleCard key={a.id} a={a} />) : <Empty icon="inbox" title="Aucun contenu pour l'instant" text="De nouvelles fiches arrivent régulièrement." />}
    </Screen>
  );
}
