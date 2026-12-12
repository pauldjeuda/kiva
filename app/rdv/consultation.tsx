import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, Group, Row, Screen, Switch, T } from '@/components/ui';
import { nextRdv } from '@/lib/derive';
import { fmtDateIso, cycleInfo } from '@/lib/cycle';
import { setState, useApp } from '@/lib/store';
import { S } from '@/theme';

/** N-03 / K-02 — Préparer ma consultation. */
export default function Consultation() {
  const app = useApp();
  const r = useRouter();
  const rdv = nextRdv(app);
  const info = cycleInfo(app.periodDays);
  const bring = ['Carnet de santé', 'Résultats d\'examens récents', 'Liste de mes médicaments', 'Mes questions'];
  return (
    <Screen title="Préparer ma consultation" subtitle={rdv ? `Prochain rendez-vous : ${fmtDateIso(rdv.date)}` : 'Avant de voir un professionnel'} backTo="/rdv">
      <Card tone="sage"><T v="small">À APPORTER</T>{bring.map((b) => <T key={b} v="body">☐ {b}</T>)}</Card>
      <Card><T v="small">EN UN COUP D'ŒIL</T>
        {info.hasData ? <T v="body">Dernières règles : {fmtDateIso(info.lastStart!.toISOString().slice(0, 10))} • cycle moyen estimé : {info.cycleLength} jours</T> : <T v="muted">Pas de données de cycle.</T>}
        {app.pregnancy ? <T v="body">Grossesse : date de référence {fmtDateIso(app.pregnancy.date)}</T> : null}
      </Card>
      <View style={{ gap: S.sm }}><T v="h2">Mes questions</T>
        {app.questions.length ? <Group>{app.questions.map((q, i) => <Row key={q.id} title={q.text} right={<Switch value={q.done} onChange={(v) => setState({ questions: app.questions.map((x) => (x.id === q.id ? { ...x, done: v } : x)) })} label={`Question posée : ${q.text}`} />} last={i === app.questions.length - 1} />)}</Group> : <T v="muted">Aucune question pour l'instant.</T>}
        <Btn label="Ajouter des questions" kind="secondary" onPress={() => r.push('/rdv' as never)} />
      </View>
      <Btn label="Préparer le rapport pour mon médecin" icon="description" onPress={() => r.push('/rdv/rapport' as never)} />
    </Screen>
  );
}
