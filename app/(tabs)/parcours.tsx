import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Chip, Chips, Confirm, Group, Row, Screen, Sheet, T } from '@/components/ui';
import { fmtDateIso, iso } from '@/lib/cycle';
import { pregInfo, ppInfo } from '@/lib/derive';
import { PARCOURS_LABEL, tabInfo } from '@/lib/nav';
import { PP_AXES, PP_PERIODS, trimester } from '@/lib/health';
import { setState, switchParcours, useApp } from '@/lib/store';
import { S } from '@/theme';

/** 4e onglet : un hub différent selon le parcours (cahier 4.2.1). */
export default function Parcours() {
  const app = useApp();
  const r = useRouter();
  const go = (p: string) => r.push(p as never);
  const info = tabInfo(app.parcours, app.discreet);
  const [quit, setQuit] = useState(false);
  const preg = pregInfo(app);
  const pp = ppInfo(app);
  const minor = app.ageBand === 'minor';

  let body: React.ReactNode;
  switch (app.parcours) {
    case 'grossesse':
      body = !preg ? (
        <>
          <Card tone="sky"><T v="title">Configurons votre grossesse</T><T v="body">Une seule date de référence suffit. Vous pourrez la modifier à tout moment.</T></Card>
          <Btn label="Dater ma grossesse" onPress={() => go('/grossesse/datation')} />
        </>
      ) : (
        <>
          <Card tone="blush"><T v="small">{preg.unit} • TRIMESTRE {preg.trimester}</T><T v="display">{preg.weeks} {preg.unit}</T><T v="body">{preg.overdue ? "La date prévue est dépassée : parlez-en à votre professionnel de santé." : `Estimation : accouchement prévu autour du ${fmtDateIso(iso(preg.dpa))}`}</T></Card>
          <Group>
            <Row icon="auto-stories" title="Cette semaine" sub="Ce qui se passe pour vous et le bébé" onPress={() => go(`/grossesse/fiche/${Math.min(41, Math.max(4, preg.saWeeks))}`)} />
            <Row icon="view-week" title="Semaine par semaine" onPress={() => go('/grossesse/semaines')} />
            <Row icon="edit-note" title="Journal de grossesse" onPress={() => go('/grossesse/journal')} />
            <Row icon="event" title="Rendez-vous" onPress={() => go('/rdv')} />
            <Row icon="flag" title="Repères du suivi" sub="Consultations et examens classiques" onPress={() => go('/grossesse/reperes')} />
            <Row icon="luggage" title="Préparer la naissance" sub="Valise, plan de naissance" onPress={() => go('/grossesse/preparation')} />
            <Row icon="monitor-weight" title="Mesures" onPress={() => go('/grossesse/mesures')} />
            <Row icon="tune" title="Réglages de la grossesse" onPress={() => go('/grossesse/reglages')} last />
          </Group>
          <Btn label="Ma grossesse se termine" kind="secondary" onPress={() => go('/grossesse/fin')} />
        </>
      );
      break;
    case 'postpartum':
      body = (
        <>
          {pp ? <Card tone="sage"><T v="small">APRÈS LA NAISSANCE</T><T v="title">{pp.period.label}</T><T v="body">{pp.period.text}</T></Card> : <Card tone="sky"><T v="body">Indiquez la date de naissance pour adapter les contenus.</T></Card>}
          <Group>
            {PP_AXES.filter((a) => !app.pp?.hiddenAxes.includes(a.id)).map((a) => <Row key={a.id} icon={a.icon as never} title={a.title} onPress={() => go(`/pp/${a.id}`)} />)}
            <Row icon="event" title="Rendez-vous" onPress={() => go('/rdv')} />
            <Row icon="tune" title="Réglages du post-partum" onPress={() => go('/pp/reglages')} />
            <Row icon="autorenew" title="Reprendre le suivi du cycle" onPress={() => go('/pp/reprise')} last />
          </Group>
        </>
      );
      break;
    case 'perte':
      body = (
        <>
          <Card tone="container"><T v="title">Vous n'êtes pas seule.</T><T v="body">Cet espace est là, au rythme que vous choisissez. Rien n'est obligatoire.</T></Card>
          <Group>
            <Row icon="menu-book" title="Ce qui peut aider" sub="Physique, émotions, proches, reprise" onPress={() => go('/perte/contenus')} />
            <Row icon="call" title="Être écoutée" sub="Lignes d'écoute et associations" onPress={() => go('/perte/ressources')} />
            {app.perte?.souvenirOn ? <Row icon="edit" title="Un espace pour moi" sub="Notes privées" onPress={() => go('/perte/souvenir')} /> : null}
            <Row icon="tune" title="Mes options" sub="Rappels, masquer, conserver" onPress={() => go('/perte/options')} />
            <Row icon="delete-outline" title="Tout effacer en un geste" onPress={() => go('/perte/effacer')} last />
          </Group>
        </>
      );
      break;
    case 'conception':
      body = (
        <>
          <Card tone="sky"><T v="body">Ces repères sont des estimations, jamais une garantie. Chaque cycle est différent.</T></Card>
          <Group>
            <Row icon="calendar-today" title="Ma fenêtre fertile estimée" onPress={() => go('/conception/fenetre')} />
            <Row icon="checklist" title="Mes habitudes" onPress={() => go('/conception/habitudes')} />
            <Row icon="medical-services" title="Préparer une consultation" onPress={() => go('/conception/consultation')} />
            <Row icon="menu-book" title="Comprendre la fertilité" onPress={() => go('/categorie/conception')} last />
          </Group>
          <Btn label="J'ai arrêté d'essayer de concevoir" kind="secondary" onPress={() => setQuit(true)} />
        </>
      );
      break;
    case 'cycle':
      body = (
        <>
          <Card tone="sky"><T v="body">Suivez votre cycle et vos symptômes. Les estimations sont toujours indiquées comme telles.</T></Card>
          <Group>
            <Row icon="calendar-today" title="Mon cycle" onPress={() => go('/cycle')} />
            <Row icon="edit-note" title="Journal" onPress={() => go('/cycle/journal')} />
            <Row icon="insights" title="Statistiques" onPress={() => go('/cycle/stats')} />
            <Row icon="event" title="Rendez-vous" onPress={() => go('/rdv')} last />
          </Group>
        </>
      );
      break;
    default:
      body = (
        <>
          <Card tone="sky"><T v="title">Choisissez ce qui vous correspond</T><T v="body">Vous pourrez changer à tout moment, sans perdre vos données.</T></Card>
          <Group>
            {(['cycle', 'conception', 'grossesse', 'postpartum'] as const).filter((p) => !(minor && p !== 'cycle')).map((p, i, a) => (
              <Row key={p} title={PARCOURS_LABEL[p]} icon="chevron-right" onPress={() => { switchParcours(p); if (p === 'grossesse') go('/grossesse/datation'); }} last={i === a.length - 1} />
            ))}
          </Group>
        </>
      );
  }
  return (
    <Screen title={info.label} subtitle={PARCOURS_LABEL[app.parcours]} back={false} tag={app.discreet ? undefined : undefined}>
      {body}
      <Confirm open={quit} onClose={() => setQuit(false)} title="Arrêter la conception ?" text="Vous passez au suivi de cycle simple. Vos données sont conservées." confirmLabel="Passer au suivi du cycle" onConfirm={() => { switchParcours('cycle'); setState((s) => ({ cycleSettings: { ...s.cycleSettings, goal: 'comprendre' } })); }} />
    </Screen>
  );
}
