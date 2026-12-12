import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Banner, Btn, Chip, Chips, Confirm, DateField, Field, Screen, T, useToast } from '@/components/ui';
import { MOODS } from '@/lib/content';
import { todayIso } from '@/lib/cycle';
import { PREG_SYMPTOMS, SEVERE_HINT } from '@/lib/health';
import { getState, setState, toggleIn, uid } from '@/lib/store';
import { S } from '@/theme';

/** G-05 — Entrée de journal de grossesse. Un symptôme « sévère » oriente vers l'écran d'alerte. */
export default function Entree() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const r = useRouter();
  const toast = useToast();
  const ex = id ? getState().pregJournal.find((e) => e.id === id) : undefined;
  const [date, setDate] = useState<string | null>(ex?.date ?? todayIso());
  const [mood, setMood] = useState<string | undefined>(ex?.mood);
  const [sym, setSym] = useState<string[]>(ex?.symptoms ?? []);
  const [severe, setSevere] = useState(!!ex?.severe);
  const [note, setNote] = useState(ex?.note ?? '');
  const [del, setDel] = useState(false);
  const save = () => {
    const e = { id: ex?.id ?? uid(), date: date ?? todayIso(), mood, symptoms: sym, note, severe: severe && sym.length > 0 };
    setState((s) => ({ pregJournal: ex ? s.pregJournal.map((x) => (x.id === ex.id ? e : x)) : [...s.pregJournal, e] }));
    toast.show('Entrée enregistrée.');
    if (e.severe) r.replace('/alerte' as never); else r.back();
  };
  return (
    <Screen title={ex ? "Modifier l'entrée" : 'Nouvelle entrée'} backTo="/grossesse/journal" footer={<><Btn label="Enregistrer" onPress={save} />{ex ? <Btn label="Supprimer" kind="danger" onPress={() => setDel(true)} /> : null}</>}>
      <DateField label="Date" value={date} onChange={setDate} max={todayIso()} />
      <View style={{ gap: S.sm }}><T v="title">Humeur</T><Chips>{MOODS.map((m) => <Chip key={m} label={m} on={mood === m} onPress={() => setMood(mood === m ? undefined : m)} />)}</Chips></View>
      <View style={{ gap: S.sm }}><T v="title">Symptômes</T><Chips>{PREG_SYMPTOMS.map((s) => <Chip key={s} label={s} on={sym.includes(s)} onPress={() => setSym(toggleIn(sym, s))} />)}</Chips></View>
      {sym.length ? <View style={{ gap: S.sm }}><Chip label="Un symptôme est sévère ou inhabituel" on={severe} onPress={() => setSevere(!severe)} icon="warning-amber" /><T v="small">{SEVERE_HINT}</T></View> : null}
      <Field label="Note" value={note} onChangeText={setNote} multiline placeholder="Facultatif" />
      <Banner icon="lock-outline" text="Cette note reste sur votre téléphone." />
      <Confirm open={del} onClose={() => setDel(false)} danger title="Supprimer cette entrée ?" text="Cette action est définitive." confirmLabel="Supprimer" onConfirm={() => { setState((s) => ({ pregJournal: s.pregJournal.filter((x) => x.id !== ex!.id) })); r.back(); }} />
    </Screen>
  );
}
