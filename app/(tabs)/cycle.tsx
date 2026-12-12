import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PeriodSheet } from '@/components/periodsheet';
import { Banner, Btn, Card, Confirm, Empty, Group, Icon, IconBtn, Row, Screen, Sheet, T, Tag, useToast } from '@/components/ui';
import { removePeriodDay, startPeriodToday, toggleSpotting } from '@/lib/actions';
import { cycleDayFor, cycleInfo, dayKind, fmtFull, iso, monthName, orientationSignals, parseIso, today, todayIso, DayKind } from '@/lib/cycle';
import { estimatesOn } from '@/lib/derive';
import { useApp } from '@/lib/store';
import { C, R, S } from '@/theme';

const KIND: Record<DayKind, string> = { period: 'Règles enregistrées', predicted: 'Règles prévues (estimation)', fertile: 'Fenêtre fertile estimée', ovulation: 'Ovulation estimée', none: '' };

export default function Cycle() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const t = today();
  const [ym, setYm] = useState({ y: t.getFullYear(), m: t.getMonth() });
  const [sel, setSel] = useState<string | null>(null);
  const [period, setPeriod] = useState<{ open: boolean; initial?: string }>({ open: false });
  const [fab, setFab] = useState(false);
  const [calc, setCalc] = useState(false);
  const [del, setDel] = useState<string | null>(null);
  const d = app.discreet;
  const est = estimatesOn(app);
  const info = cycleInfo(app.periodDays);
  const set = new Set(app.periodDays);
  const first = new Date(ym.y, ym.m, 1, 12);
  const lead = (first.getDay() + 6) % 7;
  const n = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  const step = (k: number) => { const x = new Date(ym.y, ym.m + k, 1); setYm({ y: x.getFullYear(), m: x.getMonth() }); };
  const kindOf = (dt: Date): DayKind => {
    const k = dayKind(dt, set, info);
    if (k === 'period') return k;
    if (!est.period && (k === 'predicted')) return 'none';
    if (!est.fertile && (k === 'fertile' || k === 'ovulation')) return 'none';
    return k;
  };
  const signals = est.period ? orientationSignals(app.periodDays, info) : [];
  const selDate = sel ? parseIso(sel) : null;
  const selKind = selDate ? kindOf(selDate) : 'none';
  const j = sel ? app.journal[sel] : undefined;
  const cd = selDate ? cycleDayFor(selDate, info) : null;

  return (
    <Screen back={false} title={d ? 'Agenda' : 'Calendrier'} subtitle={info.hasData && info.dayOfCycle && est.period ? `Jour ${info.dayOfCycle} du cycle (estimation)` : 'Notez, comprenez, à votre rythme'} tag={`${monthName(ym.m)} ${ym.y}`}>
      {app.parcours === 'grossesse' ? <Banner icon="pause-circle-outline" text="Le suivi du cycle est en pause pendant la grossesse. Vous pouvez toujours consulter l'historique." /> : null}
      {app.parcours === 'perte' ? <Banner icon="favorite-border" text="Un saignement après une perte n'est pas enregistré comme des règles. Vous reprenez le suivi quand vous le souhaitez." action={{ label: 'Reprendre le suivi du cycle', onPress: () => r.push('/pp/reprise' as never) }} /> : null}
      {app.cycleSettings.paused ? <Banner icon="pause-circle-outline" text="Suivi en pause : prévisions et rappels suspendus." action={{ label: 'Reprendre', onPress: () => r.push('/cycle/reglages' as never) }} /> : null}
      {!app.consentSensitive ? <Banner tone="warn" icon="lock-outline" text="L'enregistrement des données de santé est désactivé. Activez-le dans Profil > Consentements pour saisir vos règles." action={{ label: 'Gérer mes consentements', onPress: () => r.push('/profil/consentements' as never) }} /> : null}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconBtn name="chevron-left" label="Mois précédent" onPress={() => step(-1)} bg={C.surfaceContainer} />
          <T v="title" accessibilityLiveRegion="polite">{monthName(ym.m)} {ym.y}</T>
          <IconBtn name="chevron-right" label="Mois suivant" onPress={() => step(1)} bg={C.surfaceContainer} />
        </View>
        <View style={{ flexDirection: 'row' }}>{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => <View key={i} style={{ width: `${100 / 7}%`, alignItems: 'center' }}><T v="small">{x}</T></View>)}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((day, i) => {
            if (!day) return <View key={i} style={{ width: `${100 / 7}%`, height: 50 }} />;
            const dt = new Date(ym.y, ym.m, day, 12); const s = iso(dt); const k = kindOf(dt);
            const isToday = s === todayIso(); const hasJ = !!app.journal[s]; const sp = app.spotting.includes(s);
            const bg = k === 'period' ? C.primary : k === 'fertile' ? C.sky : k === 'ovulation' ? C.sage : 'transparent';
            const fg = k === 'period' ? '#fff' : C.navy;
            return (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${fmtFull(dt)}${KIND[k] ? ', ' + KIND[k] : ''}${sp ? ', spotting' : ''}${hasJ ? ', journal rempli' : ''}${isToday ? ", aujourd'hui" : ''}`} onPress={() => setSel(s)} style={{ width: `${100 / 7}%`, height: 50, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: k === 'predicted' ? 1.5 : isToday ? 2 : 0, borderStyle: k === 'predicted' ? 'dashed' : 'solid', borderColor: k === 'predicted' ? C.primary : C.navy }}>
                  <T v="label" style={{ color: fg }}>{day}</T>
                  {k === 'ovulation' ? <View style={{ position: 'absolute', top: -2, right: -2 }}><Icon name="star" size={12} color={C.primary} /></View> : null}
                  {k === 'period' ? <View style={{ position: 'absolute', bottom: 1 }}><Icon name="water-drop" size={9} color="#fff" /></View> : null}
                  {sp && k !== 'period' ? <View style={{ position: 'absolute', bottom: 1 }}><Icon name="water-drop" size={9} color={C.primary} /></View> : null}
                  {hasJ ? <View style={{ position: 'absolute', top: 1, left: 3, width: 6, height: 6, borderRadius: 3, backgroundColor: k === 'period' ? '#fff' : C.navy }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card tone="container">
        <T v="small">LÉGENDE</T>
        {([['Règles enregistrées', C.primary, 'solid'], ['Règles prévues (estimation)', 'transparent', 'dashed'], ['Fenêtre fertile estimée', C.sky, 'solid'], ['Ovulation estimée ★', C.sage, 'solid']] as const).map(([lb, bg, bs]) => (
          <View key={lb} style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center' }}>
            <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: bg, borderWidth: bs === 'dashed' ? 1.5 : 0, borderStyle: bs, borderColor: C.primary }} /><T v="body">{lb}</T>
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center' }}><View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.navy }} /><T v="body">Aujourd'hui  •  </T><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.navy }} /><T v="body">Journal rempli</T></View>
        <Pressable accessibilityRole="button" onPress={() => setCalc(true)}><T v="label" style={{ color: C.primary }}>Comment c'est calculé ?</T></Pressable>
      </Card>

      {!info.hasData && app.consentSensitive ? <Empty icon="edit-calendar" title="Aucune donnée pour l'instant" text="Saisissez la date de vos dernières règles pour voir une première estimation." action={{ label: 'Saisir mes règles', onPress: () => setPeriod({ open: true }) }} /> : null}
      {signals.map((s) => <Banner key={s.id} icon="info-outline" tone={s.level === 'consulter' ? 'warn' : 'sky'} text={s.text} action={{ label: 'En savoir plus', onPress: () => r.push('/article/duree-cycle' as never) }} />)}

      <Group>
        <Row icon="menu-book" title="Journal du jour" sub="Humeur, énergie, symptômes, notes" onPress={() => r.push('/cycle/journal' as never)} />
        <Row icon="history" title="Historique des cycles" sub="Durées et variations" onPress={() => r.push('/cycle/historique' as never)} />
        <Row icon="bar-chart" title="Statistiques" sub="Moyennes et symptômes fréquents" onPress={() => r.push('/cycle/stats' as never)} />
        <Row icon="tune" title="Réglages du suivi" sub="Durées, situations, pause" onPress={() => r.push('/cycle/reglages' as never)} last />
      </Group>

      <View style={{ alignItems: 'flex-end' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Ajouter une saisie" onPress={() => setFab(true)} style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', elevation: 4 }}><Icon name="add" color="#fff" size={30} /></Pressable>
      </View>

      <Sheet open={fab} onClose={() => setFab(false)} title="Saisie rapide">
        <Btn label="Mes règles ont commencé aujourd'hui" onPress={() => { setFab(false); const { undo } = startPeriodToday(); toast.show('Règles enregistrées.', { label: 'Annuler', onPress: undo.run }); }} />
        <Btn label="Saisir une autre date" kind="secondary" onPress={() => { setFab(false); setPeriod({ open: true }); }} />
        <Btn label="Journal du jour" kind="secondary" onPress={() => { setFab(false); r.push('/cycle/journal' as never); }} />
      </Sheet>

      <Sheet open={!!sel} onClose={() => setSel(null)} title={selDate ? fmtFull(selDate) : ''}>
        {selKind !== 'none' ? <Tag label={KIND[selKind]} tone={selKind === 'period' ? 'blush' : 'sky'} /> : null}
        {cd && est.period ? <T v="body">Jour {cd.n} du cycle{cd.estimated ? ' (estimation)' : ''}</T> : null}
        {app.spotting.includes(sel ?? '') ? <T v="body">Spotting noté ce jour.</T> : null}
        {j ? <Card tone="container"><T v="label">{[j.mood, j.energy && `énergie ${j.energy}`].filter(Boolean).join(' • ') || 'Journal rempli'}</T>{j.symptoms.length ? <T v="muted">{j.symptoms.join(', ')}</T> : null}</Card> : <T v="muted">Aucune entrée de journal.</T>}
        {sel && sel <= todayIso() ? (<>
          <Btn label="Saisir des règles à cette date" onPress={() => { const s = sel; setSel(null); setPeriod({ open: true, initial: s }); }} />
          <Btn label="Ouvrir le journal" kind="secondary" onPress={() => { const s = sel; setSel(null); r.push(`/cycle/journal?date=${s}` as never); }} />
          <Btn label={app.spotting.includes(sel) ? 'Retirer le spotting' : 'Noter un spotting'} kind="secondary" onPress={() => { toggleSpotting(sel); }} />
          {set.has(sel) ? <Btn label="Retirer ce jour de règles" kind="danger" onPress={() => { setDel(sel); }} /> : null}
        </>) : <T v="muted">Les règles ne peuvent être saisies que pour aujourd'hui ou une date passée.</T>}
      </Sheet>
      <PeriodSheet open={period.open} onClose={() => setPeriod({ open: false })} initial={period.initial} />
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="Retirer ce jour ?" text="Le jour sera retiré de vos règles et les estimations seront recalculées. Vous pourrez annuler juste après." confirmLabel="Retirer" onConfirm={() => { if (del) { const u = removePeriodDay(del); setSel(null); toast.show('Jour retiré. Estimations mises à jour.', { label: 'Annuler', onPress: u.run }); } }} />
      <Sheet open={calc} onClose={() => setCalc(false)} title="Comment c'est calculé ?">
        <T v="bodyLg">Vos prochaines règles sont estimées à partir de la durée moyenne de vos derniers cycles saisis ({info.cycleLength} jours{info.hasData ? '' : ', durée habituelle par défaut'}).</T>
        <T v="body">L'ovulation est estimée environ 11 jours avant les règles suivantes. La fenêtre fertile couvre quelques jours autour.</T>
        <Banner tone="warn" icon="warning-amber" text="Ce sont des estimations. L'application ne dit jamais qu'une période est « sûre ». Avec moins de trois cycles saisis ou des cycles irréguliers, la précision est faible." />
      </Sheet>
    </Screen>
  );
}
