import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Banner, Btn, Card, Chip, Chips, Group, Row, Screen, Switch, T, TimeField, useToast } from '@/components/ui';
import { askNotifPermission, notifGranted, rescheduleReminders } from '@/lib/services';
import { setState, useApp } from '@/lib/store';
import { S } from '@/theme';

/** N-02 — Réglages détaillés des rappels ; N-01 — bandeau « rappels non reçus ». */
export default function Rappels() {
  const app = useApp();
  const toast = useToast();
  const [granted, setGranted] = useState<boolean | null>(null);
  const [help, setHelp] = useState(false);
  useEffect(() => { notifGranted().then(setGranted); }, []);
  const n = app.notif;
  const set = async (patch: Partial<typeof n>, wantsOn = false) => {
    if (wantsOn && !(await notifGranted())) { const ok = await askNotifPermission(); setGranted(ok); if (!ok) toast.show("Les notifications sont refusées dans les réglages du téléphone."); }
    setState({ notif: { ...n, ...patch } });
    setTimeout(() => rescheduleReminders(), 80);
  };
  const stopped = app.parcours === 'perte' && app.perte?.stopReminders;
  return (
    <Screen title="Rappels" subtitle="Des mots neutres sur l'écran verrouillé" backTo="/profil" tag="Textes neutres">
      {granted === false ? <Banner tone="warn" icon="notifications-off" text="Les notifications sont bloquées sur ce téléphone : aucun rappel ne sera reçu." action={{ label: 'Ouvrir les réglages du téléphone', onPress: () => Linking.openSettings().catch(() => {}) }} /> : null}
      {stopped ? <Banner icon="favorite-border" text="Les rappels liés à la grossesse sont arrêtés, comme vous l'avez demandé." /> : null}
      <Card tone="sky"><T v="small">APERÇU SUR ÉCRAN VERROUILLÉ</T><T v="label">KIVA • {n.journal.time?.replace(':', 'h')}</T><T v="muted">C'est l'heure de votre note du soir.</T></Card>
      <Group>
        <Row icon="menu-book" title="Rappel du journal" sub={`Tous les jours à ${n.journal.time?.replace(':', 'h')}`} right={<Switch value={n.journal.on} onChange={(v) => set({ journal: { ...n.journal, on: v } }, v)} label="Rappel du journal" />} />
        <Row icon="event" title="Rendez-vous créés" sub="Uniquement ceux que vous avez ajoutés" right={<Switch value={n.rdv.on} onChange={(v) => set({ rdv: { ...n.rdv, on: v } }, v)} label="Rappel des rendez-vous" />} />
        <Row icon="water-drop" title="Règles prévues" sub="La veille de la date estimée" right={<Switch value={n.regles.on} onChange={(v) => set({ regles: { on: v } }, v)} label="Rappel des règles prévues" />} />
        <Row icon="lightbulb-outline" title="Conseil du jour" sub="Désactivé par défaut" right={<Switch value={n.conseil.on} onChange={(v) => set({ conseil: { ...n.conseil, on: v } }, v)} label="Conseil du jour" />} last />
      </Group>
      {n.journal.on ? <TimeField label="Heure du rappel du journal" value={n.journal.time ?? '20:00'} onChange={(t) => set({ journal: { ...n.journal, time: t } })} /> : null}
      <View style={{ gap: S.sm }}><T v="labelMd">Rappel de rendez-vous</T><Chips>{([['veille', 'La veille'], ['2h', '2 h avant'], ['jour', 'Le jour même']] as const).map(([k, l]) => <Chip key={k} label={l} on={n.rdv.lead === k} onPress={() => set({ rdv: { ...n.rdv, lead: k } })} />)}</Chips></View>
      <Group><Row icon="bedtime" title="Heures calmes" sub="Pas de rappel la nuit" right={<Switch value={n.quiet} onChange={(v) => set({ quiet: v })} label="Heures calmes" />} last /></Group>
      <Btn label="Je ne reçois pas mes rappels" kind="secondary" icon="help-outline" onPress={() => setHelp(!help)} />
      {help ? <Card tone="container"><T v="title">Rappels non reçus ?</T><T v="body">1. Vérifiez que les notifications KIVA sont autorisées dans les réglages du téléphone.{'\n'}2. Désactivez l'économie d'énergie pour KIVA (certaines marques bloquent les rappels).{'\n'}3. Redémarrez l'application une fois.</T></Card> : null}
    </Screen>
  );
}
