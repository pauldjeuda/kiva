import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Empty, Field, Group, Icon, Row, Screen, T, useToast } from '@/components/ui';
import { setState, uid, useApp } from '@/lib/store';
import { C, S } from '@/theme';

/** B-08 — Liste de courses (hors ligne). */
export default function Courses() {
  const app = useApp();
  const toast = useToast();
  const [txt, setTxt] = useState('');
  const add = () => { if (!txt.trim()) return; setState({ shopping: [...app.shopping, { id: uid(), text: txt.trim(), done: false }] }); setTxt(''); };
  const done = app.shopping.filter((x) => x.done).length;
  return (
    <Screen title="Liste de courses" subtitle={`${app.shopping.length - done} à acheter`} backTo="/explorer">
      <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'flex-end' }}><View style={{ flex: 1 }}><Field label="Ajouter un article" value={txt} onChangeText={setTxt} placeholder="Citron, plantain…" /></View><View style={{ width: 96 }}><Btn label="Ajouter" onPress={add} disabled={!txt.trim()} /></View></View>
      {app.shopping.length ? (
        <Group>{app.shopping.map((it, i) => (
          <Row key={it.id} title={it.text} onPress={() => setState({ shopping: app.shopping.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)) })}
            right={<View style={{ flexDirection: 'row', gap: S.md, alignItems: 'center' }}><Icon name={it.done ? 'check-box' : 'check-box-outline-blank'} color={it.done ? C.primary : C.outline} /><Pressable accessibilityRole="button" accessibilityLabel={`Supprimer ${it.text}`} onPress={() => setState({ shopping: app.shopping.filter((x) => x.id !== it.id) })} hitSlop={8}><Icon name="close" color={C.outline} /></Pressable></View>} last={i === app.shopping.length - 1} />
        ))}</Group>
      ) : <Empty icon="shopping-basket" title="Votre liste est vide" text="Ajoutez les ingrédients d'une recette ou vos propres articles." />}
      {done ? <Btn label={`Retirer les ${done} article${done > 1 ? 's' : ''} cochés`} kind="secondary" onPress={() => { setState({ shopping: app.shopping.filter((x) => !x.done) }); toast.show('Articles retirés.'); }} /> : null}
      <T v="small">Votre liste reste sur ce téléphone.</T>
    </Screen>
  );
}
