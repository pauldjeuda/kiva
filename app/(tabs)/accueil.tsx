import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Empty, Icon, IconBtn, Progress, Screen, Section, Sheet, T, Tag, useToast } from '@/components/ui';
import { endPeriodToday, startPeriodToday, syncOpenPeriod } from '@/lib/actions';
import { cycleInfo, fmtLong, fmtDateIso, diffDays, orientationSignals, phaseOf, today, todayIso } from '@/lib/cycle';
import { DAILY_TIPS, tipOfDay } from '@/lib/content';
import { nextRdv, ppInfo, pregInfo, rdvIn, recommendations } from '@/lib/derive';
import { setState, useApp } from '@/lib/store';
import { useRemoteNotice } from '@/lib/remote';
import { C, S } from '@/theme';
import { CycleRing, WeekStrip } from '@/components/ring';
import { addDays, dayKind, iso, weekdayShort } from '@/lib/cycle';

export default function Accueil() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const notice = useRemoteNotice();
  const [why, setWhy] = useState<string | null>(null);
  useEffect(() => { syncOpenPeriod(); }, []);
  const d = app.discreet;
  const info = cycleInfo(app.periodDays);
  const preg = pregInfo(app);
  const pp = ppInfo(app);
  const rdv = nextRdv(app);
  const tip = tipOfDay();
  const recos = recommendations(app);
  const periodSet = new Set(app.periodDays);
  const signals = orientationSignals(app.periodDays, info).slice(0, 1);
  const go = (p: string) => r.push(p as never);
  const cyc = app.parcours === 'cycle' || app.parcours === 'conception';

  let main: React.ReactNode = null;
  if (cyc) {
    if (!info.hasData) main = (
      <Card tone="blush">
        <T v="small">{d ? 'VOTRE AGENDA' : 'VOTRE CYCLE'}</T>
        <T v="h1">Commençons par vos dernières règles</T>
        <T v="body">Une seule date suffit pour une première estimation. Vous pouvez aussi la saisir plus tard.</T>
        <Btn label="Saisir la date de mes dernières règles" icon="edit-calendar" onPress={() => go('/cycle')} />
      </Card>
    ); else if (app.cycleSettings.paused) main = (
      <Card tone="container"><T v="title">Suivi en pause</T><T v="body">Les estimations et rappels sont suspendus. Votre historique est conservé.</T><Btn label="Reprendre le suivi" kind="secondary" onPress={() => { setState({ cycleSettings: { ...app.cycleSettings, paused: false } }); toast.show('Suivi repris.'); }} /></Card>
    ); else {
      const toNext = info.nextStart ? diffDays(info.nextStart, today()) : null;
      const showF = app.parcours === 'conception' && app.cycleSettings.showFertility && info.ovulation ? true : null;
      main = (
        <Card tone="blush">
          <T v="small">{d ? 'AUJOURD\'HUI' : 'VOTRE CYCLE • ESTIMATION'}</T>
          <CycleRing info={info} showFertile={app.cycleSettings.showFertility && !app.cycleSettings.situations.length} title={app.periodOpen ? 'Règles en cours' : toNext !== null && toNext > 0 ? `Règles dans ${toNext} j` : `Jour ${info.dayOfCycle}`} sub={`Jour ${info.dayOfCycle} • estimation`} />
          <WeekStrip onPress={() => go('/cycle')} days={Array.from({ length: 7 }, (_, i) => { const dt = addDays(today(), i - 3); return { label: weekdayShort(dt), num: dt.getDate(), kind: dayKind(dt, periodSet, info), today: i === 3, iso: iso(dt) }; })} />
          <T v="h1">Jour {info.dayOfCycle}</T>
          <T v="body">{phaseOf(info, periodSet)}</T>
          {toNext !== null ? <T v="body">{toNext > 0 ? `Prochaines règles estimées ${toNext === 1 ? 'demain' : `dans ${toNext} jours`} (${fmtLong(info.nextStart!)})` : toNext === 0 ? "Prochaines règles estimées aujourd'hui" : `Règles estimées il y a ${-toNext} jour${-toNext > 1 ? 's' : ''}, sans saisie`}</T> : null}
          {info.irregular ? <T v="small">Cycles variables : l'estimation est une plage, de précision réduite.</T> : null}
          {showF ? <T v="body">Fenêtre fertile estimée autour du {fmtLong(info.ovulation!)}. C'est une estimation : elle ne remplace ni contraception ni avis médical.</T> : null}
          <View style={{ gap: S.sm }}>
            {app.periodOpen
              ? <Btn label="Mes règles sont terminées" onPress={() => { const { undo } = endPeriodToday(); toast.show('Fin des règles enregistrée.', { label: 'Annuler', onPress: undo.run }); }} />
              : <Btn label="Mes règles ont commencé aujourd'hui" onPress={() => { const { undo } = startPeriodToday(); toast.show('Règles enregistrées.', { label: 'Annuler', onPress: undo.run }); }} />}
            <Btn label="Ouvrir le journal du jour" kind="secondary" onPress={() => go('/cycle/journal')} />
          </View>
        </Card>
      );
    }
  } else if (app.parcours === 'grossesse') {
    main = !preg ? (
      <Card tone="sage"><T v="small">{d ? 'MON SUIVI' : 'GROSSESSE'}</T><T v="h1">Configurez votre grossesse</T><T v="body">Une date suffit pour voir la semaine, le trimestre et le terme estimé.</T><Btn label="Ajouter une date" onPress={() => go('/grossesse/datation')} /></Card>
    ) : (
      <Card tone="sage">
        <T v="small">{d ? 'MON SUIVI' : 'GROSSESSE • ESTIMATION'}</T>
        <T v="h1">{d ? `Semaine ${preg.weeks}` : `Semaine ${preg.weeks} ${preg.unit}`}</T>
        <T v="body">{preg.trimester}{preg.trimester === 1 ? 'er' : 'e'} trimestre{app.pregnancy?.countdown ? preg.overdue ? ' • terme estimé dépassé' : ` • terme estimé dans ${preg.daysLeft} jours` : ''}</T>
        <Progress value={preg.progress} label="Progression de la grossesse" />
        {preg.overdue ? <Banner tone="warn" icon="info-outline" text="Le terme estimé est dépassé. Parlez-en à votre professionnel de santé : aucune pression, chaque bébé arrive à son heure." /> : null}
        <Btn label="Fiche de la semaine" onPress={() => go(`/grossesse/fiche/${Math.min(41, Math.max(4, preg.saWeeks))}`)} />
        {rdv ? <T v="label">Prochain rendez-vous : {rdv.title}, {rdvIn(rdv.date)}</T> : <Btn label="Ajouter un rendez-vous" kind="secondary" onPress={() => go('/rdv/nouveau')} />}
      </Card>
    );
  } else if (app.parcours === 'postpartum') {
    main = !pp ? (
      <Card tone="sage"><T v="small">{d ? 'MON SUIVI' : 'APRÈS LA NAISSANCE'}</T><T v="h1">Prenez soin de vous</T><T v="body">Indiquez votre date d'accouchement pour des repères adaptés, ou lisez les contenus sans rien saisir.</T><Btn label="Indiquer la date" onPress={() => go('/pp/reglages')} /><Btn label="Voir la récupération" kind="secondary" onPress={() => go('/pp/recuperation')} /></Card>
    ) : (
      <Card tone="sage">
        <T v="small">{d ? 'MON SUIVI' : 'APRÈS LA NAISSANCE'}</T>
        <T v="h1">{pp.days < 14 ? `Jour ${pp.days}` : `${pp.weeks} semaines`}</T>
        <T v="body">{pp.period.label} : {pp.period.text}</T>
        <T v="small">Ce sont des repères, jamais une obligation ni un retard.</T>
        <Btn label="Voir la récupération" onPress={() => go('/pp/recuperation')} />
        <Btn label="Signes d'alerte" kind="secondary" icon="health-and-safety" onPress={() => go('/alerte')} />
      </Card>
    );
  } else if (app.parcours === 'perte') {
    main = (
      <Card tone="container">
        <T v="h1">Nous sommes avec vous</T>
        <T v="body">Prenez le temps qu'il vous faut. Rien n'est automatique : vous choisissez les contenus, les rappels et ce que vous conservez.</T>
        <Btn label="Mon espace" onPress={() => go('/perte')} />
        <Btn label="Parler à quelqu'un maintenant" kind="secondary" icon="support-agent" onPress={() => go('/alerte/detresse')} />
      </Card>
    );
  } else {
    main = (
      <Card tone="sky">
        <T v="small">EXPLORATION</T>
        <T v="h1">Lire, comprendre, à votre rythme</T>
        <T v="body">Aucun suivi, aucun compte nécessaire. Choisissez un parcours quand vous le souhaitez.</T>
        <Btn label="Explorer les contenus" onPress={() => go('/explorer')} />
        <Btn label="Choisir un parcours" kind="secondary" onPress={() => go('/parcours')} />
      </Card>
    );
  }

  return (
    <Screen back={false} title={d ? 'Bonjour' : app.name ? `Bonjour, ${app.name}` : 'Bonjour'} subtitle="Voici votre journée" tag={app.account.mode === 'guest' ? 'Mode invité' : 'Compte actif'}
      right={<IconBtn name={d ? 'visibility-off' : 'visibility'} label={d ? 'Désactiver le mode discret' : 'Activer le mode discret'} onPress={() => { setState({ discreet: !d }); toast.show(!d ? 'Mode discret activé : libellés neutres.' : 'Mode discret désactivé.'); }} />}>
      {notice.update ? <Banner tone="warn" icon="system-update" text="Une nouvelle version de KIVA est nécessaire pour continuer à recevoir les mises à jour des contenus." /> : null}
      {notice.announcement ? <Banner icon="campaign" text={`${notice.announcement.title} — ${notice.announcement.body}`} /> : null}
      {main}
      {signals.map((sg) => <Banner key={sg.id} icon="info-outline" tone={sg.level === 'consulter' ? 'warn' : 'sky'} text={sg.text} action={{ label: 'En savoir plus', onPress: () => go('/article/retard-regles') }} />)}
      <Pressable accessibilityRole="button" accessibilityLabel={`Conseil du jour : ${tip.text}`} onPress={() => go(`/article/${tip.article}`)}>
        <Card tone="sky"><View style={{ flexDirection: 'row', gap: S.md }}><Icon name="lightbulb-outline" color={C.primary} /><View style={{ flex: 1, gap: 2 }}><T v="small">CONSEIL DU JOUR</T><T v="body">{tip.text}</T></View></View></Card>
      </Pressable>
      {(rdv || app.notif.journal.on) ? (
        <Section title="Prochain rappel">
          {rdv ? <Card onPress={() => go(`/rdv/${rdv.id}`)} label={`Rendez-vous ${rdv.title}`}><View style={{ flexDirection: 'row', gap: S.md }}><Icon name="event" color={C.primary} /><View style={{ flex: 1 }}><T v="title">{rdv.title}</T><T v="muted">{fmtDateIso(rdv.date)} à {rdv.time.replace(':', 'h')} • {rdvIn(rdv.date)}</T></View></View></Card> : null}
          {app.notif.journal.on ? <Card onPress={() => go('/rdv/rappels')} label="Rappel du soir"><View style={{ flexDirection: 'row', gap: S.md }}><Icon name="notifications-active" color={C.primary} /><View style={{ flex: 1 }}><T v="title">Rappel du soir • {app.notif.journal.time?.replace(':', 'h')}</T><T v="muted">Libellé neutre sur l'écran verrouillé</T></View></View></Card> : null}
        </Section>
      ) : null}
      <Section title="Raccourcis">
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          {([['edit', 'Saisir', '/cycle/journal'], ['calendar-today', d ? 'Agenda' : 'Calendrier', '/cycle'], ['menu-book', 'Lire', '/explorer']] as const).map(([ic, lb, to]) => (
            <Pressable key={lb} accessibilityRole="button" accessibilityLabel={lb} onPress={() => go(to)} style={{ flex: 1, minHeight: 84, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.outlineVariant, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Icon name={ic} color={C.primary} /><T v="labelMd">{lb}</T>
            </Pressable>
          ))}
        </View>
      </Section>
      <Section title="Pour vous" action={app.hideFeed ? undefined : <Pressable accessibilityRole="button" accessibilityLabel="Masquer les recommandations" onPress={() => { setState({ hideFeed: true }); toast.show('Recommandations masquées. Réactivez-les dans Profil.'); }}><T v="labelMd" style={{ color: C.primary }}>Masquer</T></Pressable>}>
        {recos.length ? recos.map(({ article: a, why: w }) => (
          <Card key={a.id} onPress={() => go(`/article/${a.id}`)} label={a.title}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Tag label={a.category} tone="sky" /><T v="small">{a.minutes} min</T></View>
            <T v="title">{a.title}</T>
            <T v="muted" numberOfLines={2}>{a.summary}</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Pourquoi je vois ça ?" onPress={() => setWhy(w)} hitSlop={8}><T v="small" style={{ color: C.primary }}>Pourquoi je vois ça ?</T></Pressable>
          </Card>
        )) : <Empty icon="visibility-off" title={app.hideFeed ? 'Recommandations masquées' : 'Rien à recommander pour le moment'} text="Vous pouvez toujours explorer tous les contenus." action={{ label: app.hideFeed ? 'Réactiver' : 'Explorer', onPress: () => (app.hideFeed ? setState({ hideFeed: false }) : go('/explorer')) }} />}
      </Section>
      <Section title="Besoin d'aide ?">
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          {([['health-and-safety', "Signes d'alerte", '/alerte'], ['event', 'Rendez-vous', '/rdv'], ['support-agent', "Parler à quelqu'un", '/alerte/detresse']] as const).map(([ic, lb, to]) => (
            <Pressable key={lb} accessibilityRole="button" accessibilityLabel={lb} onPress={() => go(to)} style={{ flex: 1, minHeight: 88, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.outlineVariant, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 6 }}>
              <Icon name={ic} color={C.primary} /><T v="labelMd" style={{ textAlign: 'center' }}>{lb}</T>
            </Pressable>
          ))}
        </View>
      </Section>
      <Sheet open={!!why} onClose={() => setWhy(null)} title="Pourquoi je vois ça ?"><T v="bodyLg">{why}</T><T v="body">Aucune recommandation ne suppose un diagnostic. Vous pouvez masquer les recommandations ou une catégorie à tout moment.</T></Sheet>
    </Screen>
  );
}
export { DAILY_TIPS, todayIso };
