import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { OnbScreen } from '@/components/onb';
import { Btn, Card, Icon, T } from '@/components/ui';
import { askNotifPermission, rescheduleReminders } from '@/lib/services';
import { getState, setState } from '@/lib/store';
import { C, S } from '@/theme';

/** E-10 — Explication avant l'invite système (ONB-010) ; rien n'est programmé sans choix explicite (ONB-011). */
export default function RappelsOnb() {
  const r = useRouter();
  const done = () => r.push('/onb/compte' as never);
  const allow = async () => {
    const ok = await askNotifPermission();
    const s = getState();
    setState({ remindersAsked: true, notif: { ...s.notif, journal: { ...s.notif.journal, on: ok } } });
    rescheduleReminders();
    done();
  };
  return (
    <OnbScreen step="rappels" n={5} title="Des rappels discrets ?" subtitle="C'est vous qui décidez." footer={<><Btn label="Autoriser les rappels" onPress={allow} /><Btn label="Pas maintenant" kind="secondary" onPress={() => { setState({ remindersAsked: true }); done(); }} /></>}>
      <Card tone="sky">
        <T v="small">APERÇU SUR ÉCRAN VERROUILLÉ</T>
        <View style={{ backgroundColor: C.surface, borderRadius: 16, padding: S.md, flexDirection: 'row', gap: S.md, alignItems: 'center' }}>
          <Icon name="notifications" color={C.primary} /><View style={{ flex: 1 }}><T v="label">KIVA • 20h00</T><T v="muted">C'est l'heure de votre note du soir.</T></View>
        </View>
      </Card>
      <T v="bodyLg">Les rappels sont écrits avec des mots neutres : jamais « règles », « grossesse » ou « fertilité » sur l'écran verrouillé. Ils sont désactivables en un geste, et seuls ceux que vous créez sont envoyés.</T>
    </OnbScreen>
  );
}
