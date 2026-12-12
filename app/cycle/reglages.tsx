import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, Chip, Chips, Confirm, Group, Row, Screen, Switch, T, useToast } from '@/components/ui';
import { eraseCycleHistory } from '@/lib/actions';
import { setState, switchParcours, useApp } from '@/lib/store';
import { rescheduleReminders } from '@/lib/services';
import { S } from '@/theme';

/** C-09 — Réglages du suivi. */
export default function ReglagesCycle() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const st = app.cycleSettings;
  const [del, setDel] = useState(false);
  const up = (p: Partial<typeof st>) => { setState({ cycleSettings: { ...st, ...p } }); setTimeout(() => rescheduleReminders(), 50); };
  return (
    <Screen title="Réglages du suivi" subtitle="Ajustez vos estimations" backTo="/cycle">
      <View style={{ gap: S.sm }}><T v="title">Durée habituelle du cycle</T>
        <Chips>{[24, 26, 28, 30, 32, 35].map((n) => <Chip key={n} label={`${n} j`} on={st.cycleLength === n} onPress={() => up({ cycleLength: n })} />)}<Chip label="Je ne sais pas" on={st.cycleLength === null} onPress={() => up({ cycleLength: null })} /></Chips>
        <T v="small">Sert aux estimations tant que l'historique est insuffisant.</T></View>
      <View style={{ gap: S.sm }}><T v="title">Durée habituelle des règles</T>
        <Chips>{[3, 4, 5, 6, 7].map((n) => <Chip key={n} label={`${n} j`} on={st.periodLength === n} onPress={() => up({ periodLength: n })} />)}<Chip label="Je ne sais pas" on={st.periodLength === null} onPress={() => up({ periodLength: null })} /></Chips></View>
      {app.ageBand !== 'minor' ? <View style={{ gap: S.sm }}><T v="title">Objectif</T>
        <Chips><Chip label="Comprendre mon cycle" on={st.goal === 'comprendre'} onPress={() => { up({ goal: 'comprendre' }); if (app.parcours === 'conception') switchParcours('cycle'); }} /><Chip label="Je souhaite concevoir" on={st.goal === 'concevoir'} onPress={() => { up({ goal: 'concevoir' }); if (app.parcours === 'cycle') switchParcours('conception'); }} /></Chips>
        <T v="small">Adapte l'accueil et les contenus ; aucun objectif n'est présenté comme meilleur qu'un autre.</T></View> : null}
      <Group>
        <Row icon="rule" title="Situations qui désactivent les estimations" sub={st.situations.length ? `${st.situations.length} déclarée(s)` : 'Contraception hormonale, allaitement…'} onPress={() => r.push('/cycle/situations' as never)} />
        <Row title="Estimations de fertilité" sub="Afficher la fenêtre fertile et l'ovulation" right={<Switch value={st.showFertility} onChange={(v) => up({ showFertility: v })} label="Afficher les estimations de fertilité" />} />
        <Row title="Observations de fertilité" sub="Glaire, test d'ovulation, température (désactivé par défaut)" right={<Switch value={st.sensitiveFertility} onChange={(v) => up({ sensitiveFertility: v })} label="Activer les observations de fertilité" />} />
        <Row title="Activité sexuelle" sub="Rubrique très sensible, désactivée par défaut" right={<Switch value={st.sensitiveSex} onChange={(v) => up({ sensitiveSex: v })} label="Activer la rubrique activité sexuelle" />} />
        <Row title="Rappel : règles prévues" sub="Un rappel neutre la veille" right={<Switch value={app.notif.regles.on} onChange={(v) => { setState({ notif: { ...app.notif, regles: { on: v } } }); setTimeout(() => rescheduleReminders(), 50); }} label="Rappel des règles prévues" />} last />
      </Group>
      <Card tone="container"><View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}><View style={{ flex: 1 }}><T v="title">Mettre le suivi en pause</T><T v="muted" style={{ fontSize: 14 }}>Suspend les prévisions et les rappels, sans supprimer l'historique.</T></View><Switch value={st.paused} onChange={(v) => { up({ paused: v }); toast.show(v ? 'Suivi en pause.' : 'Suivi repris.'); }} label="Mettre le suivi en pause" /></View></Card>
      <Btn label="Supprimer tout l'historique du cycle" kind="danger" onPress={() => setDel(true)} />
      <Confirm open={del} onClose={() => setDel(false)} danger title="Supprimer l'historique du cycle ?" text="Toutes vos règles, entrées de journal et statistiques du cycle seront effacées de cet appareil. Cette action est définitive. Pensez à exporter vos données avant." confirmLabel="Tout supprimer" onConfirm={() => { eraseCycleHistory(); toast.show('Historique du cycle supprimé.'); r.replace('/cycle' as never); }} />
    </Screen>
  );
}
