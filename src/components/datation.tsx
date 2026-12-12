import React, { useState } from 'react';
import { View } from 'react-native';
import { Banner, Btn, Card, Chip, Chips, DateField, Sheet, T, useToast } from './ui';
import { addDays, diffDays, fmtDateIso, iso, parseIso, pregnancyWeeks, today, todayIso } from '../lib/cycle';
import { getState, setState } from '../lib/store';
import { trimester } from '../lib/health';
import { S } from '../theme';

type Method = 'ddr' | 'dpa' | 'echo' | 'inconnu';
const LABEL: Record<Method, string> = { ddr: 'Dernières règles', dpa: "Date prévue d'accouchement", echo: 'Échographie de datation', inconnu: 'Je ne sais pas' };

/** G-01 « Configuration et datation » (assistant) et G-11 « Changer la date de référence » (feuille de confirmation). */
export function DatationForm({ onDone, submitLabel = 'Enregistrer' }: { onDone: () => void; submitLabel?: string }) {
  const existing = getState().pregnancy;
  const [method, setMethod] = useState<Method>(existing?.method ?? 'ddr');
  const [date, setDate] = useState<string | null>(null);
  const [sa, setSa] = useState(12);
  const [confirm, setConfirm] = useState(false);
  const toast = useToast();

  // date de référence interne = équivalent « dernières règles » pour ddr/echo, DPA pour dpa
  const ref = (() => {
    if (!date) return null;
    if (method === 'echo') return iso(addDays(parseIso(date), -sa * 7));
    return date;
  })();
  const storeMethod: 'ddr' | 'echo' | 'dpa' = method === 'inconnu' ? 'ddr' : method;
  const w = ref && method !== 'inconnu' ? pregnancyWeeks(ref, method === 'dpa' ? 'dpa' : 'ddr') : null;
  const tooLong = !!w && w.saWeeks > 44;
  const tooEarly = !!w && w.saWeeks < 0;
  const futureDdr = method === 'ddr' && !!date && date > todayIso();

  const save = () => {
    if (method === 'inconnu') { setState({ pregnancy: null }); toast.show("D'accord. Une consultation permet de dater la grossesse."); onDone(); return; }
    if (!ref) return;
    const prev = getState().pregnancy;
    setState({ pregnancy: { method: storeMethod, date: ref, convention: prev?.convention ?? 'SA', countdown: prev?.countdown ?? true, history: prev ? [...prev.history, { date: prev.date, savedAt: todayIso() }] : [] } });
    toast.show('Date de référence enregistrée.');
    onDone();
  };
  const trigger = () => { if (existing && ref && method !== 'inconnu') setConfirm(true); else save(); };
  const oldW = existing ? pregnancyWeeks(existing.date, existing.method === 'dpa' ? 'dpa' : 'ddr') : null;
  const disabled = method !== 'inconnu' && (!ref || futureDdr || tooEarly);

  return (
    <View style={{ gap: S.xl }}>
      <View style={{ gap: S.sm }}>
        <T v="h2">Comment connaissez-vous votre grossesse ?</T>
        <T v="muted">Une seule date suffit : l'application en déduit la semaine, le trimestre et la date prévue.</T>
        <Chips>{(Object.keys(LABEL) as Method[]).map((m) => <Chip key={m} label={LABEL[m]} on={method === m} onPress={() => { setMethod(m); setDate(null); }} />)}</Chips>
      </View>
      {method === 'inconnu' ? (
        <Banner icon="local-hospital" text="Pas de souci. Une consultation (ou une échographie) permet de dater précisément la grossesse. En attendant, vous avez accès aux contenus généraux et aux signes d'alerte." tone="sky" />
      ) : (
        <>
          <DateField
            label={method === 'ddr' ? 'Premier jour des dernières règles' : method === 'dpa' ? "Date prévue d'accouchement (donnée par un professionnel)" : "Date de l'échographie de datation"}
            value={date} onChange={setDate} max={method === 'dpa' ? undefined : todayIso()}
            hint="Les professionnels comptent les semaines à partir du premier jour des dernières règles (SA)."
          />
          {method === 'echo' ? (
            <View style={{ gap: S.sm }}>
              <T v="labelMd">Âge de la grossesse indiqué sur le compte rendu (SA)</T>
              <Chips>{[8, 10, 12, 14, 16, 18, 20, 22].map((n) => <Chip key={n} label={`${n} SA`} on={sa === n} onPress={() => setSa(n)} />)}</Chips>
            </View>
          ) : null}
          {futureDdr ? <Banner icon="error-outline" tone="warn" text="Cette date est dans le futur. Vérifiez-la ou choisissez « Je ne sais pas »." /> : null}
          {tooLong ? <Banner icon="error-outline" tone="warn" text="Cette date correspond à plus de 44 semaines. Vérifiez la date : un professionnel de santé peut vous aider à la confirmer." /> : null}
          {w && !tooEarly && !futureDdr ? (
            <Card tone="sage">
              <T v="small">ESTIMATION — À CONFIRMER PAR UN PROFESSIONNEL</T>
              <T v="h1">{w.saWeeks} SA + {w.saDays} j</T>
              <T v="body">{trimester(w.saWeeks)}{trimester(w.saWeeks) === 1 ? 'er' : 'e'} trimestre • Date prévue : {fmtDateIso(iso(w.dpa))}</T>
            </Card>
          ) : null}
        </>
      )}
      <Btn label={submitLabel} onPress={trigger} disabled={disabled} />
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Changer la date de référence" footer={<><Btn label="Confirmer le changement" onPress={() => { setConfirm(false); save(); }} /><Btn label="Annuler" kind="secondary" onPress={() => setConfirm(false)} /></>}>
        <Card tone="container"><T v="small">ANCIENNE DATE</T><T v="title">{existing ? fmtDateIso(existing.date) : ''}</T>{oldW ? <T v="muted">Semaine {oldW.saWeeks} SA • terme {fmtDateIso(iso(oldW.dpa))}</T> : null}</Card>
        <Card tone="sage"><T v="small">NOUVELLE DATE</T><T v="title">{ref ? fmtDateIso(ref) : ''}</T>{w ? <T v="muted">Semaine {w.saWeeks} SA • terme {fmtDateIso(iso(w.dpa))}</T> : null}</Card>
        <T v="body">Seront recalculés : la semaine affichée, les fiches hebdomadaires, la date prévue, le compte à rebours et les rappels liés aux rendez-vous. L'ancienne date reste dans l'historique.</T>
      </Sheet>
    </View>
  );
}
export { diffDays };
