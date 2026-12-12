import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Card, Empty, Row, Group, Screen, T, Tag } from '@/components/ui';
import { cycleStats, fmtDateIso, iso, pastCycles } from '@/lib/cycle';
import { useApp } from '@/lib/store';

/** C-06 — Historique des cycles ; formulation « variation de X jours », sans étiquette « irrégulier ». */
export default function Historique() {
  const app = useApp();
  const r = useRouter();
  const cycles = [...pastCycles(app.periodDays)].reverse();
  const st = cycleStats(app.periodDays, app.excludedCycles);
  return (
    <Screen title="Historique" subtitle="Vos cycles saisis" backTo="/cycle">
      {!cycles.length ? <Empty icon="history" title="Aucun cycle enregistré" text="Vos cycles apparaîtront ici après la saisie de vos règles." action={{ label: 'Saisir mes règles', onPress: () => r.replace('/cycle' as never) }} /> : (
        <>
          {st.lowData ? <Banner icon="info-outline" text={`Peu de données : ${st.count} cycle${st.count > 1 ? 's' : ''} complet${st.count > 1 ? 's' : ''}. Les moyennes seront plus fiables avec au moins trois cycles.`} /> : null}
          <Group>{cycles.map((c, i) => {
            const k = iso(c.start); const ex = app.excludedCycles.includes(k);
            const v = c.length && st.avgCycle ? Math.round(c.length - st.avgCycle) : null;
            return <Row key={k} icon="water-drop" title={`Début le ${fmtDateIso(k)}`} sub={`${c.length ? c.length + ' jours' : 'cycle en cours'} • règles ${c.periodLength} j${v !== null && v !== 0 ? ` • variation de ${Math.abs(v)} j` : ''}${ex ? ' • exclu des moyennes' : ''}`} onPress={() => r.push(`/cycle/detail?start=${k}` as never)} last={i === cycles.length - 1} />;
          })}</Group>
          <Card tone="container"><T v="small">MOYENNES (sur {st.count} cycle{st.count > 1 ? 's' : ''})</T><T v="body">Cycle : {st.avgCycle ? `${st.avgCycle} jours` : '—'} • Règles : {st.avgPeriod ? `${st.avgPeriod} jours` : '—'}</T></Card>
          {st.variation !== null && st.variation > 7 ? <Tag label={`Variation de ${st.variation} jours entre vos cycles`} tone="sky" /> : null}
        </>
      )}
    </Screen>
  );
}
