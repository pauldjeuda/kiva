import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Chip, Chips, Group, Row, Screen, Switch, T } from '@/components/ui';
import { DatationForm } from '@/components/datation';
import { fmtDateIso } from '@/lib/cycle';
import { setState, useApp } from '@/lib/store';
import { View } from 'react-native';
import { S } from '@/theme';

/** G-14 — Réglages de la grossesse. */
export default function Reglages() {
  const app = useApp();
  const r = useRouter();
  const p = app.pregnancy;
  const up = (patch: Partial<NonNullable<typeof p>>) => p && setState({ pregnancy: { ...p, ...patch } });
  return (
    <Screen title="Réglages de la grossesse" backTo="/parcours">
      {p ? <>
        <View style={{ gap: S.sm }}><T v="title">Unité d'affichage</T><Chips><Chip label="Semaines d'aménorrhée (SA)" on={p.convention === 'SA'} onPress={() => up({ convention: 'SA' })} /><Chip label="Semaines de grossesse (SG)" on={p.convention === 'SG'} onPress={() => up({ convention: 'SG' })} /></Chips></View>
        <Group>
          <Row title="Compte à rebours" sub="Affiche les jours restants estimés" right={<Switch value={p.countdown} onChange={(v) => up({ countdown: v })} label="Compte à rebours" />} />
          <Row icon="event" title="Date de référence" sub={fmtDateIso(p.date)} onPress={() => r.push('/grossesse/datation' as never)} />
          <Row icon="monitor-weight" title="Mesures" onPress={() => r.push('/grossesse/mesures' as never)} last />
        </Group>
        {p.history.length ? <T v="small">Date modifiée {p.history.length} fois.</T> : null}
      </> : <T v="body">Aucune grossesse configurée.</T>}
    </Screen>
  );
}
