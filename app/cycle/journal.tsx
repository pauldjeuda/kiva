import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Btn, Card, Chip, Chips, DateField, Field, Screen, Sheet, T, useToast } from '@/components/ui';
import { deleteJournal } from '@/lib/actions';
import { ENERGY, FERTILITY_OBS, MOODS, PAIN, PAIN_ZONES, SLEEP, SYMPTOMS } from '@/lib/content';
import { todayIso } from '@/lib/cycle';
import { JournalEntry, setState, useApp } from '@/lib/store';
import { S } from '@/theme';

const empty = (): JournalEntry => ({ symptoms: [], note: '' });
/** C-04 — Journal du jour, avec C-05 sélection des symptômes. Aucune rubrique n'est obligatoire. */
export default function Journal() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [d, setD] = useState(date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIso());
  const [e, setE] = useState<JournalEntry>(app.journal[d] ?? empty());
  const [sym, setSym] = useState(false);
  const [q, setQ] = useState('');
  const [severe, setSevere] = useState(false);
  useEffect(() => { setE(app.journal[d] ?? empty()); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const up = (p: Partial<JournalEntry>) => setE((x) => ({ ...x, ...p }));
  const tog = (arr: string[] | undefined, v: string) => ((arr ?? []).includes(v) ? (arr ?? []).filter((x) => x !== v) : [...(arr ?? []), v]);
  const recents = Array.from(new Set(Object.values(app.journal).flatMap((j) => j.symptoms))).slice(0, 4);
  const all = SYMPTOMS.filter((s) => s.toLowerCase().includes(q.toLowerCase()));
  const save = () => {
    const sv = e.pain === 'Forte' || severe;
    setState((s) => ({ journal: { ...s.journal, [d]: { ...e, severe: sv } } }));
    toast.show('Journal enregistré.');
    if (sv) r.replace('/alerte?ctx=cycle' as never); else r.back();
  };
  const has = !!app.journal[d];
  return (
    <Screen title="Journal du jour" subtitle="Tout est facultatif et reste sur votre téléphone" tag="Privé" backTo="/cycle" footer={<>
      <Btn label="Enregistrer" onPress={save} />
      {has ? <Btn label="Supprimer cette entrée" kind="ghost" onPress={() => { const u = deleteJournal(d); toast.show('Entrée supprimée.', { label: 'Annuler', onPress: u.run }); r.back(); }} /> : null}
    </>}>
      <DateField label="Jour" value={d} onChange={setD} max={todayIso()} />
      <Section2 t="Humeur"><Chips>{MOODS.map((m) => <Chip key={m} label={m} on={e.mood === m} onPress={() => up({ mood: e.mood === m ? undefined : m })} />)}</Chips></Section2>
      <Section2 t="Énergie"><Chips>{ENERGY.map((m) => <Chip key={m} label={m} on={e.energy === m} onPress={() => up({ energy: e.energy === m ? undefined : m })} />)}</Chips></Section2>
      <Section2 t="Douleur"><Chips>{PAIN.map((m) => <Chip key={m} label={m} on={e.pain === m} onPress={() => up({ pain: e.pain === m ? undefined : m })} />)}</Chips>
        {e.pain && e.pain !== 'Aucune' ? <><T v="small">Zone (facultatif)</T><Chips>{PAIN_ZONES.map((z) => <Chip key={z} label={z} on={e.painZone === z} onPress={() => up({ painZone: e.painZone === z ? undefined : z })} />)}</Chips></> : null}
        {e.pain === 'Forte' ? <Card tone="warn"><T v="body">Une douleur forte peut justifier un avis médical. À l'enregistrement, nous vous montrerons comment être orientée.</T></Card> : null}
      </Section2>
      <Section2 t="Symptômes">
        <Chips>{e.symptoms.map((s) => <Chip key={s} label={s} on onPress={() => up({ symptoms: tog(e.symptoms, s) })} />)}<Chip label="Choisir…" icon="add" onPress={() => setSym(true)} /></Chips>
        <Chip label={severe ? 'Symptôme sévère : oui' : 'Un symptôme est sévère'} on={severe} icon="warning-amber" onPress={() => setSevere(!severe)} />
      </Section2>
      <Section2 t="Sommeil"><Chips>{SLEEP.map((m) => <Chip key={m} label={m} on={e.sleep === m} onPress={() => up({ sleep: e.sleep === m ? undefined : m })} />)}</Chips></Section2>
      {app.cycleSettings.sensitiveFertility ? <Section2 t="Observations de fertilité"><Chips>{FERTILITY_OBS.map((m) => <Chip key={m} label={m} on={(e.fertility ?? []).includes(m)} onPress={() => up({ fertility: tog(e.fertility, m) })} />)}</Chips></Section2> : null}
      {app.cycleSettings.sensitiveSex ? <Section2 t="Activité sexuelle (très sensible)"><Chips>{([['non', 'Non'], ['oui-protege', 'Oui, protégée'], ['oui-non-protege', 'Oui, non protégée']] as const).map(([k, l]) => <Chip key={k} label={l} on={e.sex === k} onPress={() => up({ sex: e.sex === k ? undefined : k })} />)}</Chips></Section2> : null}
      <Field label="Notes privées" value={e.note} onChangeText={(t) => up({ note: t })} multiline placeholder="Ce que vous voulez garder en tête…" hint="Jamais envoyé à des services d'analyse." />
      <Sheet open={sym} onClose={() => setSym(false)} title="Symptômes" footer={<Btn label="Terminé" onPress={() => setSym(false)} />}>
        <Field label="Rechercher" value={q} onChangeText={setQ} placeholder="crampes, fatigue…" />
        {recents.length && !q ? <View style={{ gap: S.sm }}><T v="small">RÉCENTS</T><Chips>{recents.map((s) => <Chip key={s} label={s} on={e.symptoms.includes(s)} onPress={() => up({ symptoms: tog(e.symptoms, s) })} />)}</Chips></View> : null}
        <Chips>{all.map((s) => <Chip key={s} label={s} on={e.symptoms.includes(s)} onPress={() => up({ symptoms: tog(e.symptoms, s) })} />)}</Chips>
        {!all.length ? <T v="muted">Aucun résultat. Ajoutez-le dans vos notes.</T> : null}
      </Sheet>
    </Screen>
  );
}
const Section2 = ({ t, children }: { t: string; children: React.ReactNode }) => <View style={{ gap: S.sm }}><T v="title">{t}</T>{children}</View>;
