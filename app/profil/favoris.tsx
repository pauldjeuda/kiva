import React from 'react';
import { useRouter } from 'expo-router';
import { Empty, Group, Row, Screen } from '@/components/ui';
import { FAV_LABELS, favRoute } from '@/lib/content';
import { useApp } from '@/lib/store';

/** B-09 — Mes favoris. */
export default function Favoris() {
  const app = useApp();
  const r = useRouter();
  return (
    <Screen title="Mes favoris" backTo="/profil">
      {app.favorites.length ? <Group>{app.favorites.map((f, i) => <Row key={f} icon="favorite" title={FAV_LABELS[f] ?? f} onPress={() => r.push(favRoute(f) as never)} last={i === app.favorites.length - 1} />)}</Group> : <Empty icon="favorite-border" title="Aucun favori" text="Touchez le cœur sur un contenu pour le retrouver ici." action={{ label: 'Explorer', onPress: () => r.push('/explorer' as never) }} />}
    </Screen>
  );
}
