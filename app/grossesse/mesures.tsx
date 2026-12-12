import React, { useState } from 'react';
import { Banner, Btn, Chip, Chips, DateField, Empty, Field, Group, Row, Screen, Sheet, Switch, T, useToast } from '@/components/ui';
import { fmtDateIso, todayIso } from '@/lib/cycle';
import { setState, uid, useApp } from '@/lib/store';

/** G-13 — Mesures (poids, tension) : module optionnel, désactivé par défaut. */
export default function Mesures() {
  const app = useApp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'poids' | 'tension' | 'autre'>('poids');
  const [val, setVal] = useState('');
  const [date, setDate] = useState<string | null>(todayIso());
  const list = [...app.measures].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Screen title="Mesures" subtitle="Facultatif, jamais de jugement" backTo="/parcours" footer={app.measuresOn ? <Btn label="Ajouter une mesure" icon="add" onPress={() => setOpen(true)} /> : undefined}>
      <Group><Row title="Suivre mes mesures" sub="Désactivé par défaut" right={<Switch value={app.measuresOn} onChange={(v) => setState({ measuresOn: v })} label="Suivre mes mesures" />} last /></Group>
      {app.measuresOn ? (list.length ? <Group>{list.map((m, i) => <Row key={m.id} title={`${m.kind === 'poids' ? 'Poids' : m.kind === 'tension' ? 'Tension' : 'Autre'} : ${m.value}`} sub={fmtDateIso(m.date)} right={<Chip label="Supprimer" onPress={() => setState((s) => ({ measures: s.measures.filter((x) => x.id !== m.id) }))} />} last={i === list.length - 1} />)}</Group> : <Empty icon="monitor-weight" title="Aucune mesure" />) : null}
      <Banner icon="info-outline" text="KIVA n'interprète pas ces valeurs. Seul votre professionnel de santé peut le faire." />
      <Sheet open={open} onClose={() => setOpen(false)} title="Nouvelle mesure" footer={<Btn label="Enregistrer" disabled={!val.trim()} onPress={() => { setState((s) => ({ measures: [...s.measures, { id: uid(), date: date ?? todayIso(), kind, value: val.trim() }] })); setVal(''); setOpen(false); toast.show('Mesure enregistrée.'); }} />}>
        <Chips>{(['poids', 'tension', 'autre'] as const).map((k) => <Chip key={k} label={k[0].toUpperCase() + k.slice(1)} on={kind === k} onPress={() => setKind(k)} />)}</Chips>
        <Field label="Valeur" value={val} onChangeText={setVal} placeholder={kind === 'poids' ? 'ex. 62 kg' : kind === 'tension' ? 'ex. 11/7' : ''} />
        <DateField label="Date" value={date} onChange={setDate} max={todayIso()} />
      </Sheet>
    </Screen>
  );
}
