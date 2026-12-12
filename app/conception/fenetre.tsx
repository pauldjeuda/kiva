import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Screen, T } from '@/components/ui';
import { cycleInfo, fmtLong, addDays } from '@/lib/cycle';
import { useApp } from '@/lib/store';

/** K-01 — Fenêtre fertile estimée (toujours une estimation). */
export default function Fenetre() {
  const app = useApp();
  const r = useRouter();
  const info = cycleInfo(app.periodDays);
  const paused = app.cycleSettings.paused || !app.cycleSettings.showFertility || app.cycleSettings.situations.length > 0;
  return (
    <Screen title="Ma fenêtre fertile" subtitle="Une estimation, jamais une certitude" backTo="/parcours" tag="Estimation">
      {paused ? <Banner tone="warn" icon="info-outline" text="Les estimations sont désactivées dans vos réglages ou à cause d'une situation déclarée (contraception, allaitement…)." /> : null}
      {!paused && info.hasData && info.ovulation ? (
        <>
          <Card tone="sage"><T v="small">FENÊTRE FERTILE ESTIMÉE</T><T v="display">{fmtLong(addDays(info.ovulation, -5))} → {fmtLong(addDays(info.ovulation, 1))}</T><T v="body">Ovulation estimée vers le {fmtLong(info.ovulation)}.</T></Card>
          {info.irregular ? <Banner tone="warn" text="Vos cycles sont irréguliers : cette estimation est peu fiable." /> : null}
        </>
      ) : !paused ? <Card tone="sky"><T v="body">Pas assez de données. Enregistrez vos règles pour obtenir une estimation.</T></Card> : null}
      <Banner icon="info-outline" text="Ces repères ne garantissent ni une grossesse ni son absence. Chaque cycle varie." />
      <Btn label="Enregistrer mes règles" onPress={() => r.push('/cycle' as never)} />
      <Btn label="Journal et observations" kind="secondary" onPress={() => r.push('/cycle/journal' as never)} />
    </Screen>
  );
}
