import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Banner, Btn, Card, Confirm, Screen, T, useToast } from '@/components/ui';
import { addDays, fmtDateIso, iso, parseIso, pastCycles } from '@/lib/cycle';
import { setState, useApp } from '@/lib/store';

/** C-07 — Détail d'un cycle (exclusion des moyennes sans justification, suppression avec confirmation). */
export default function CycleDetail() {
  const { start } = useLocalSearchParams<{ start?: string }>();
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [del, setDel] = useState(false);
  const c = pastCycles(app.periodDays).find((x) => iso(x.start) === start);
  if (!c) return <Screen title="Cycle" backTo="/cycle/historique"><Banner icon="info-outline" text="Ce cycle n'existe plus." /></Screen>;
  const days = Array.from({ length: c.periodLength }, (_, i) => iso(addDays(c.start, i)));
  const end = c.length ? addDays(c.start, c.length - 1) : null;
  const jr = Object.entries(app.journal).filter(([d]) => d >= iso(c.start) && (!end || d <= iso(end))).sort();
  const ex = app.excludedCycles.includes(iso(c.start));
  return (
    <Screen title="Détail du cycle" subtitle={`Début le ${fmtDateIso(iso(c.start))}`} backTo="/cycle/historique">
      <Card><T v="title">{c.length ? `${c.length} jours` : 'Cycle en cours'}</T><T v="body">Règles : {c.periodLength} jour{c.periodLength > 1 ? 's' : ''} ({fmtDateIso(days[0])} → {fmtDateIso(days[days.length - 1])})</T></Card>
      <Card tone="container"><T v="small">JOURNAL SUR CE CYCLE</T>{jr.length ? jr.map(([d, j]) => <T key={d} v="body">{fmtDateIso(d)} : {[j.mood, j.energy && `énergie ${j.energy}`, ...j.symptoms].filter(Boolean).join(', ') || 'entrée vide'}</T>) : <T v="muted">Aucune entrée.</T>}</Card>
      <Btn label={ex ? 'Réinclure dans les moyennes' : 'Exclure des moyennes'} kind="secondary" onPress={() => { setState({ excludedCycles: ex ? app.excludedCycles.filter((x) => x !== iso(c.start)) : [...app.excludedCycles, iso(c.start)] }); toast.show(ex ? 'Cycle réinclus.' : 'Cycle exclu des moyennes, sans raison à donner.'); }} />
      <T v="small">Maladie, voyage, contraception d'urgence… vous n'avez pas à vous justifier.</T>
      <Btn label="Supprimer ce cycle" kind="danger" onPress={() => setDel(true)} />
      <Confirm open={del} onClose={() => setDel(false)} danger title="Supprimer ce cycle ?" text="Les jours de règles de ce cycle seront supprimés et les estimations recalculées. Vous pourrez annuler juste après."
        confirmLabel="Supprimer" onConfirm={() => { const before = app.periodDays; setState({ periodDays: app.periodDays.filter((d) => !days.includes(d)) }); toast.show('Cycle supprimé. Estimations mises à jour.', { label: 'Annuler', onPress: () => setState({ periodDays: before }) }); r.back(); }} />
    </Screen>
  );
}
