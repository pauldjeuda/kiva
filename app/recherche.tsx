import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Chip, Chips, Empty, Field, Icon, Screen, T, Tag, useToast } from '@/components/ui';
import { normalize, SEARCH_INDEX, SUGGESTIONS } from '@/lib/content';
import { setState, toggleIn, useApp } from '@/lib/store';
import { C, S } from '@/theme';

/** A-08 recherche et suggestions, A-09 résultats (recherche locale hors ligne). */
export default function Recherche() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [q, setQ] = useState('');
  const n = normalize(q.trim());
  const res = n ? SEARCH_INDEX.filter((x) => !(x.sensitive && app.discreet) && n.split(/\s+/).every((w) => x.text.includes(w))) : [];
  const run = (t: string) => { setQ(t); if (t.trim()) setState({ recents: [t, ...app.recents.filter((x) => x !== t)].slice(0, 5) }); };
  return (
    <Screen title="Rechercher" subtitle="Dans tous les contenus, même hors ligne" backTo="/explorer">
      <Field label="Votre recherche" value={q} onChangeText={setQ} placeholder="fer, règles douloureuses…" />
      {!n ? (
        <View style={{ gap: S.md }}>
          {app.recents.length ? <><T v="small">RÉCENTES</T><Chips>{app.recents.map((s) => <Chip key={s} label={s} icon="history" onPress={() => run(s)} />)}</Chips></> : null}
          <T v="small">SUGGESTIONS</T><Chips>{SUGGESTIONS.map((s) => <Chip key={s} label={s} onPress={() => run(s)} />)}</Chips>
        </View>
      ) : res.length ? (
        <View style={{ gap: S.md }} accessibilityLiveRegion="polite">
          <T v="h2">Résultats ({res.length})</T>
          {res.map((x) => (
            <Card key={x.id} onPress={() => { run(q); r.push(x.to as never); }} label={x.title}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Tag label={x.kind} tone={x.tone === 'surface' ? 'container' : x.tone} />
                {x.favId ? <Pressable accessibilityRole="button" accessibilityLabel={app.favorites.includes(x.favId) ? 'Retirer des favoris' : 'Ajouter aux favoris'} onPress={() => { setState({ favorites: toggleIn(app.favorites, x.favId!) }); toast.show(app.favorites.includes(x.favId!) ? 'Retiré des favoris.' : 'Ajouté aux favoris.'); }} hitSlop={8}><Icon name={app.favorites.includes(x.favId) ? 'favorite' : 'favorite-border'} color={C.primary} /></Pressable> : null}</View>
              <T v="title">{x.title}</T><T v="muted" numberOfLines={2}>{x.blurb}</T>
            </Card>
          ))}
        </View>
      ) : <Empty icon="search-off" title="Aucun résultat" text="Essayez un autre mot, ou parcourez les catégories." action={{ label: 'Voir les catégories', onPress: () => r.replace('/explorer' as never) }} />}
    </Screen>
  );
}
