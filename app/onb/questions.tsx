import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { OnbScreen } from '@/components/onb';
import { DatationForm } from '@/components/datation';
import { Banner, Btn, Chip, Chips, DateField, T } from '@/components/ui';
import { getState, setState, useStore } from '@/lib/store';
import { addDays, iso, parseIso, todayIso, diffDays, today } from '@/lib/cycle';
import { S } from '@/theme';

/** E-06 à E-09 — Questions du parcours, toutes facultatives (ONB-002), avec validation des dates sans jugement. */
export default function Questions() {
  const r = useRouter();
  const parcours = useStore((s) => s.parcours);
  const goOn = () => r.push('/onb/rappels' as never);
  if (parcours === 'grossesse') return (
    <OnbScreen step="questions" n={4} title="Votre grossesse" subtitle="Une date suffit. Vous pouvez aussi passer." footer={<Btn label="Plus tard" kind="ghost" onPress={goOn} />}>
      <DatationForm onDone={goOn} submitLabel="Enregistrer et continuer" />
    </OnbScreen>
  );
  if (parcours === 'postpartum') return <PostQ onDone={goOn} />;
  return <CycleQ onDone={goOn} conception={parcours === 'conception'} />;
}

function CycleQ({ onDone, conception }: { onDone: () => void; conception: boolean }) {
  const [last, setLast] = useState<string | null>(null);
  const [cl, setCl] = useState<number | null>(null);
  const [pl, setPl] = useState<number | null>(null);
  const old = !!last && diffDays(today(), parseIso(last)) > 120;
  const save = () => {
    const s = getState();
    const days: string[] = [...s.periodDays];
    if (last && !old) for (let i = 0; i < (pl ?? 5); i++) days.push(iso(addDays(parseIso(last), i)));
    setState({ periodDays: Array.from(new Set(days)), cycleSettings: { ...s.cycleSettings, cycleLength: cl, periodLength: pl, goal: conception ? 'concevoir' : 'comprendre' } });
    onDone();
  };
  return (
    <OnbScreen step="questions" n={4} title={conception ? 'Votre cycle' : 'Vos dernières règles'} subtitle="Chaque question est facultative : ces informations servent à une première estimation." footer={<><Btn label="Enregistrer et continuer" onPress={save} /><Btn label="Plus tard" kind="ghost" onPress={onDone} /></>}>
      <DateField label="Premier jour de vos dernières règles" value={last} onChange={setLast} max={todayIso()} hint="Cela sert à estimer vos prochaines règles. Vous pouvez la modifier plus tard." />
      {old ? <Banner tone="warn" icon="info-outline" text="Cette date est ancienne. Plutôt que de supposer, KIVA ne l'utilisera pas : vous pourrez saisir vos règles au fil des cycles." /> : null}
      <View style={{ gap: S.sm }}>
        <T v="labelMd">Durée habituelle du cycle</T>
        <Chips>{[24, 26, 28, 30, 32, 35].map((n) => <Chip key={n} label={`${n} jours`} on={cl === n} onPress={() => setCl(n)} />)}<Chip label="Je ne sais pas" on={cl === null} onPress={() => setCl(null)} /></Chips>
      </View>
      <View style={{ gap: S.sm }}>
        <T v="labelMd">Durée habituelle des règles</T>
        <Chips>{[3, 4, 5, 6, 7].map((n) => <Chip key={n} label={`${n} jours`} on={pl === n} onPress={() => setPl(n)} />)}<Chip label="Je ne sais pas" on={pl === null} onPress={() => setPl(null)} /></Chips>
      </View>
    </OnbScreen>
  );
}

function PostQ({ onDone }: { onDone: () => void }) {
  const [d, setD] = useState<string | null>(null);
  const [mode, setMode] = useState<'basse' | 'cesarienne' | null>(null);
  const [feed, setFeed] = useState<'oui' | 'non' | 'mixte' | null>(null);
  return (
    <OnbScreen step="questions" n={4} title="Après la naissance" subtitle="Seule la date d'accouchement sert à ajuster le parcours." footer={<><Btn label="Enregistrer et continuer" onPress={() => { setState({ pp: { birthDate: d, mode, feeding: feed, hiddenAxes: [] } }); onDone(); }} /><Btn label="Plus tard" kind="ghost" onPress={() => { setState({ pp: { birthDate: null, mode: null, feeding: null, hiddenAxes: [] } }); onDone(); }} /></>}>
      <DateField label="Date d'accouchement" value={d} onChange={setD} max={todayIso()} />
      <View style={{ gap: S.sm }}><T v="labelMd">Type d'accouchement (facultatif)</T><Chips><Chip label="Voie basse" on={mode === 'basse'} onPress={() => setMode('basse')} /><Chip label="Césarienne" on={mode === 'cesarienne'} onPress={() => setMode('cesarienne')} /><Chip label="Je préfère ne pas dire" on={mode === null} onPress={() => setMode(null)} /></Chips></View>
      <View style={{ gap: S.sm }}><T v="labelMd">Allaitement (facultatif)</T><Chips>{(['oui', 'non', 'mixte'] as const).map((k) => <Chip key={k} label={k === 'oui' ? 'Oui' : k === 'non' ? 'Non' : 'Mixte'} on={feed === k} onPress={() => setFeed(k)} />)}<Chip label="Plus tard" on={feed === null} onPress={() => setFeed(null)} /></Chips></View>
    </OnbScreen>
  );
}
