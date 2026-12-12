import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Empty, Group, Row, Screen, T } from '@/components/ui';
import { fmtDateIso, todayIso } from '@/lib/cycle';
import { rdvIn } from '@/lib/derive';
import { setState, uid, useApp } from '@/lib/store';
import { View } from 'react-native';
import { S } from '@/theme';
import { Field } from '@/components/ui';
import { useState } from 'react';

/** G-06 — Liste des rendez-vous + questions à poser (liées à un rendez-vous ou libres). */
export default function Rdvs() {
  const app = useApp();
  const r = useRouter();
  const [q, setQ] = useState('');
  const up = app.rdvs.filter((x) => x.date >= todayIso() && !x.done).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = app.rdvs.filter((x) => x.date < todayIso() || x.done).sort((a, b) => b.date.localeCompare(a.date));
  const hidden = app.parcours === 'perte' && app.perte?.stopReminders;
  return (
    <Screen title="Mes rendez-vous" subtitle="Consultations, examens, vaccinations" backTo="/accueil" footer={<Btn label="Nouveau rendez-vous" icon="add" onPress={() => r.push('/rdv/nouveau' as never)} />}>
      {hidden ? <Banner icon="notifications-off" text="Les rappels sont arrêtés selon votre choix." /> : null}
      <View style={{ gap: S.sm }}>
        <T v="h2">À venir</T>
        {up.length ? <Group>{up.map((x, i) => <Row key={x.id} icon="event" title={x.title} sub={`${fmtDateIso(x.date)} à ${x.time.replace(':', 'h')} • ${rdvIn(x.date)}${x.place ? ' • ' + x.place : ''}`} onPress={() => r.push(`/rdv/${x.id}` as never)} last={i === up.length - 1} />)}</Group> : <Empty icon="event" title="Aucun rendez-vous à venir" text="Ajoutez-en un pour recevoir un rappel neutre." />}
      </View>
      {past.length ? <View style={{ gap: S.sm }}><T v="h2">Passés</T><Group>{past.map((x, i) => <Row key={x.id} icon="history" title={x.title} sub={fmtDateIso(x.date)} onPress={() => r.push(`/rdv/${x.id}` as never)} last={i === past.length - 1} />)}</Group></View> : null}
      <View style={{ gap: S.sm }}>
        <T v="h2">Mes questions</T>
        {app.questions.map((x) => <Card key={x.id} onPress={() => setState({ questions: app.questions.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) })} label={x.text}><T v="body" style={{ textDecorationLine: x.done ? 'line-through' : 'none' }}>{x.done ? '✓ ' : '○ '}{x.text}</T></Card>)}
        <Field label="Ajouter une question" value={q} onChangeText={setQ} placeholder="À demander à mon professionnel…" />
        <Btn label="Ajouter" kind="secondary" disabled={!q.trim()} onPress={() => { setState({ questions: [...app.questions, { id: uid(), text: q.trim(), done: false }] }); setQ(''); }} />
      </View>
      <Group>
        <Row icon="fact-check" title="Préparer ma consultation" sub="Documents, questions, résumé" onPress={() => r.push('/rdv/consultation' as never)} />
        <Row icon="description" title="Rapport pour mon médecin" sub="Aperçu et export PDF" onPress={() => r.push('/rdv/rapport' as never)} />
        <Row icon="notifications" title="Rappels" sub="Réglages détaillés" onPress={() => r.push('/rdv/rappels' as never)} last />
      </Group>
    </Screen>
  );
}
