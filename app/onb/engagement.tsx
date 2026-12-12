import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { OnbScreen } from '@/components/onb';
import { Btn, Card, Icon, T, IconName } from '@/components/ui';
import { setState } from '@/lib/store';
import { C, S } from '@/theme';

const PROMISES: { icon: IconName; t: string; d: string }[] = [
  { icon: 'phone-android', t: 'Sur votre téléphone', d: 'Vos données de santé restent sur cet appareil. Rien n\'est envoyé sans votre choix.' },
  { icon: 'visibility-off', t: 'Discrétion', d: 'Un mode discret et un code de verrouillage cachent le sujet des regards.' },
  { icon: 'do-not-disturb-on', t: 'Pas de revente, pas de publicité', d: 'Vos données ne sont jamais vendues ni utilisées pour du ciblage.' },
  { icon: 'delete-outline', t: 'Vous gardez la main', d: 'Vous pouvez exporter ou tout effacer en quelques appuis.' },
];
/** E-04 — Engagement de confidentialité (avant toute donnée de santé, ONB-003). */
export default function Engagement() {
  const r = useRouter();
  return (
    <OnbScreen step="engagement" n={2} title="Votre vie privée d'abord" subtitle="Quatre engagements, en langage simple." footer={<Btn label="J'ai compris, continuer" onPress={() => { setState({ privacyAck: true }); r.push('/onb/consentements' as never); }} />}>
      {PROMISES.map((p) => (
        <Card key={p.t}><View style={{ flexDirection: 'row', gap: S.md }}><Icon name={p.icon} color={C.primary} /><View style={{ flex: 1, gap: 2 }}><T v="title">{p.t}</T><T v="body">{p.d}</T></View></View></Card>
      ))}
      <Btn label="Lire la politique de confidentialité" kind="secondary" onPress={() => r.push('/profil/confidentialite-detail' as never)} />
    </OnbScreen>
  );
}
