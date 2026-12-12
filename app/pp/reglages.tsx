import React from 'react';
import { Chip, Chips, DateField, Group, Row, Screen, Switch, T } from '@/components/ui';
import { View } from 'react-native';
import { todayIso } from '@/lib/cycle';
import { PP_AXES } from '@/lib/health';
import { setState, toggleIn, useApp } from '@/lib/store';
import { S } from '@/theme';

/** P-08 — Réglages du post-partum. */
export default function PpReglages() {
  const app = useApp();
  const pp = app.pp ?? { birthDate: null, mode: null, feeding: null, hiddenAxes: [] };
  const up = (p: Partial<typeof pp>) => setState({ pp: { ...pp, ...p } });
  return (
    <Screen title="Réglages après la naissance" backTo="/parcours">
      <DateField label="Date de naissance" value={pp.birthDate} onChange={(d) => up({ birthDate: d })} max={todayIso()} />
      <View style={{ gap: S.sm }}><T v="title">Mode d'accouchement</T><Chips><Chip label="Voie basse" on={pp.mode === 'basse'} onPress={() => up({ mode: pp.mode === 'basse' ? null : 'basse' })} /><Chip label="Césarienne" on={pp.mode === 'cesarienne'} onPress={() => up({ mode: pp.mode === 'cesarienne' ? null : 'cesarienne' })} /></Chips></View>
      <View style={{ gap: S.sm }}><T v="title">Alimentation du bébé</T><Chips>{(['oui', 'mixte', 'non'] as const).map((f) => <Chip key={f} label={f === 'oui' ? 'Allaitement' : f === 'mixte' ? 'Mixte' : 'Biberon'} on={pp.feeding === f} onPress={() => up({ feeding: pp.feeding === f ? null : f })} />)}</Chips></View>
      <T v="title">Rubriques affichées</T>
      <Group>{PP_AXES.map((a, i) => <Row key={a.id} title={a.title} right={<Switch value={!pp.hiddenAxes.includes(a.id)} onChange={() => up({ hiddenAxes: toggleIn(pp.hiddenAxes, a.id) })} label={a.title} />} last={i === PP_AXES.length - 1} />)}</Group>
    </Screen>
  );
}
