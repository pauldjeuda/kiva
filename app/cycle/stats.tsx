import React from 'react';
import { View } from 'react-native';
import { Banner, Card, Empty, Screen, T } from '@/components/ui';
import { cycleStats, fmtShort, pastCycles } from '@/lib/cycle';
import { useApp } from '@/lib/store';
import { C, S } from '@/theme';

/** C-08 — Statistiques : jamais calculées sur des données inventées ; graphique + équivalent texte (CYC-043). */
export default function Stats() {
  const app = useApp();
  const st = cycleStats(app.periodDays, app.excludedCycles);
  const lens = pastCycles(app.periodDays).filter((c) => c.length !== null).slice(-8);
  const max = Math.max(35, ...lens.map((c) => c.length ?? 0));
  const freq: Record<string, number> = {};
  Object.values(app.journal).forEach((j) => j.symptoms.forEach((s) => { freq[s] = (freq[s] ?? 0) + 1; }));
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <Screen title="Statistiques" subtitle={`Basées sur ${st.count} cycle${st.count > 1 ? 's' : ''} saisi${st.count > 1 ? 's' : ''}`} backTo="/cycle">
      {!st.count ? <Empty icon="bar-chart" title="Pas encore de statistiques" text="Elles apparaissent après un cycle complet saisi. Rien n'est extrapolé." /> : (
        <>
          {st.lowData ? <Banner icon="info-outline" text="Peu de données : les valeurs sont indicatives (moins de trois cycles complets)." /> : null}
          <Card><T v="small">DURÉE DES CYCLES</T>
            <View accessible accessibilityLabel={`Graphique : ${lens.map((c) => c.length + ' jours').join(', ')}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 120 }}>
              {lens.map((c, i) => <View key={i} style={{ flex: 1, alignItems: 'center', gap: 2 }}><T v="small">{c.length}</T><View style={{ width: '100%', height: ((c.length ?? 0) / max) * 90, backgroundColor: C.primary, borderRadius: 6 }} /></View>)}
            </View>
          </Card>
          <Card tone="container"><T v="small">ÉQUIVALENT EN TEXTE</T>
            {lens.map((c, i) => <T key={i} v="body">{fmtShort(c.start)} : {c.length} jours, règles {c.periodLength} j</T>)}
            <T v="label">Moyenne cycle : {st.avgCycle} j • règles : {st.avgPeriod} j • variation : {st.variation ?? 0} j</T>
          </Card>
        </>
      )}
      <Card><T v="small">SYMPTÔMES LES PLUS FRÉQUENTS</T>{top.length ? top.map(([s, n]) => <T key={s} v="body">{s} : {n} fois</T>) : <T v="muted">Pas assez d'entrées de journal.</T>}</Card>
      <View style={{ gap: S.sm }} />
    </Screen>
  );
}
