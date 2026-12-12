import React from 'react';
import { View } from 'react-native';
import { Banner, Chip, Chips, Group, Row, Screen, Switch, T } from '@/components/ui';
import { setState, useApp } from '@/lib/store';
import { S } from '@/theme';

/** R-13 — Langue et affichage. */
export default function Langue() {
  const app = useApp();
  return (
    <Screen title="Langue et affichage" backTo="/profil">
      <View style={{ gap: S.sm }}><T v="title">Langue</T><Chips><Chip label="Français" on={app.language === 'fr'} onPress={() => setState({ language: 'fr' })} /><Chip label="English (bientôt)" on={false} /></Chips></View>
      <Group><Row icon="format-size" title="Texte plus grand" right={<Switch value={app.largeText} onChange={(v) => setState({ largeText: v })} label="Texte plus grand" />} last /></Group>
      <Banner icon="info-outline" text="Seul le français est disponible dans cette version." />
    </Screen>
  );
}
