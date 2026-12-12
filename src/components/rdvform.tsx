import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, Btn, Chip, Chips, Confirm, DateField, Field, Screen, T, TimeField, Switch, useToast, Card } from './ui';
import { APPT_TYPES } from '../lib/health';
import { rescheduleReminders } from '../lib/services';
import { setState, uid, useApp, Rdv } from '../lib/store';
import { todayIso } from '../lib/cycle';
import { S } from '../theme';

export function RdvForm({ id }: { id?: string }) {
  const app = useApp(); const r = useRouter(); const toast = useToast();
  const cur = app.rdvs.find((x) => x.id === id);
  const [type, setType] = useState(cur?.type ?? APPT_TYPES[0]);
  const [title, setTitle] = useState(cur?.title ?? '');
  const [date, setDate] = useState<string | null>(cur?.date ?? null);
  const [time, setTime] = useState(cur?.time ?? '09:00');
  const [place, setPlace] = useState(cur?.place ?? '');
  const [note, setNote] = useState(cur?.note ?? '');
  const [remind, setRemind] = useState(cur?.remind ?? true);
  const [del, setDel] = useState(false);
  const save = () => {
    const x: Rdv = { id: cur?.id ?? uid(), type, title: title.trim() || type, date: date!, time, place, note, remind, done: cur?.done };
    setState({ rdvs: cur ? app.rdvs.map((y) => (y.id === cur.id ? x : y)) : [...app.rdvs, x] });
    setTimeout(() => rescheduleReminders(), 80);
    toast.show('Rendez-vous enregistré.'); r.back();
  };
  const linked = app.questions.filter((q) => q.rdvId === cur?.id);
  return (
    <Screen title={cur ? 'Mon rendez-vous' : 'Nouveau rendez-vous'} backTo="/rdv" footer={<>
      <Btn label="Enregistrer" disabled={!date} onPress={save} />
      {cur ? <Btn label={cur.done ? 'Marquer comme à venir' : 'Marquer comme effectué'} kind="secondary" onPress={() => { setState({ rdvs: app.rdvs.map((y) => (y.id === cur.id ? { ...y, done: !y.done } : y)) }); r.back(); }} /> : null}
      {cur ? <Btn label="Supprimer" kind="ghost" onPress={() => setDel(true)} /> : null}</>}>
      <View style={{ gap: S.sm }}><T v="labelMd">Type</T><Chips>{APPT_TYPES.map((t) => <Chip key={t} label={t} on={type === t} onPress={() => setType(t)} />)}</Chips></View>
      <Field label="Intitulé (facultatif)" value={title} onChangeText={setTitle} placeholder={type} />
      <DateField label="Date" value={date} onChange={setDate} min={cur ? undefined : todayIso()} />
      <TimeField label="Heure" value={time} onChange={setTime} />
      <Field label="Lieu (facultatif)" value={place} onChangeText={setPlace} />
      <Field label="Notes" value={note} onChangeText={setNote} multiline />
      <Card><View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}><View style={{ flex: 1 }}><T v="title">Me rappeler</T><T v="muted" style={{ fontSize: 14 }}>Rappel neutre, sans mot sensible.</T></View><Switch value={remind} onChange={setRemind} label="Me rappeler ce rendez-vous" /></View></Card>
      {remind && !app.notif.rdv.on ? <Banner icon="info-outline" text="Les rappels de rendez-vous sont désactivés dans les réglages." action={{ label: 'Les activer', onPress: () => { setState({ notif: { ...app.notif, rdv: { ...app.notif.rdv, on: true } } }); setTimeout(() => rescheduleReminders(), 80); } }} /> : null}
      {linked.length ? <Card tone="sky"><T v="small">QUESTIONS LIÉES</T>{linked.map((q) => <T key={q.id} v="body">• {q.text}</T>)}</Card> : null}
      <Confirm open={del} onClose={() => setDel(false)} danger title="Supprimer ce rendez-vous ?" text="Le rendez-vous et son rappel seront supprimés." confirmLabel="Supprimer" onConfirm={() => { setState({ rdvs: app.rdvs.filter((y) => y.id !== cur?.id) }); setTimeout(() => rescheduleReminders(), 80); toast.show('Rendez-vous supprimé.'); r.back(); }} />
    </Screen>
  );
}
