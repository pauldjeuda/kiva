import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Btn, Chip, Chips, DateField, Sheet, T, useToast } from './ui';
import { savePeriod } from '../lib/actions';
import { Flow, setState } from '../lib/store';
import { todayIso } from '../lib/cycle';
import { S } from '../theme';

/** C-03 — Ajouter ou modifier des règles (début, fin facultative, intensité). */
export function PeriodSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: string }) {
  const toast = useToast();
  const [start, setStart] = useState<string | null>(initial ?? todayIso());
  const [end, setEnd] = useState<string | null>(null);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (open) { setStart(initial ?? todayIso()); setEnd(null); setFlow(null); setErr(null); } }, [open, initial]);
  const save = () => {
    if (!start) return;
    const r = savePeriod(start, end);
    if (!r.ok) { setErr(r.error); return; }
    if (flow) setState((s) => ({ flow: { ...s.flow, [start]: flow } }));
    toast.show('Règles enregistrées.', { label: 'Annuler', onPress: r.undo.run });
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Saisir des règles" footer={<Btn label="Enregistrer" onPress={save} disabled={!start} />}>
      <DateField label="Premier jour" value={start} onChange={(d) => { setStart(d); setErr(null); }} max={todayIso()} />
      <DateField label="Dernier jour (facultatif)" value={end} onChange={(d) => { setEnd(d); setErr(null); }} max={todayIso()} min={start ?? undefined} hint="Sans date de fin, les règles sont considérées comme en cours." />
      <View style={{ gap: S.sm }}>
        <T v="labelMd">Intensité du premier jour (facultatif)</T>
        <Chips>{(['spotting', 'leger', 'moyen', 'abondant'] as Flow[]).map((f) => <Chip key={f} label={{ spotting: 'Spotting', leger: 'Léger', moyen: 'Moyen', abondant: 'Abondant' }[f]} on={flow === f} onPress={() => setFlow(flow === f ? null : f)} />)}</Chips>
        <T v="small">Le spotting est distinct des règles et ne démarre pas un nouveau cycle.</T>
      </View>
      {err ? <T v="label" style={{ color: '#BA1A1A' }} accessibilityLiveRegion="assertive">{err}</T> : null}
    </Sheet>
  );
}
