import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo } from '@/components/brand';
import { Btn, Icon, T, IconName } from '@/components/ui';
import { setState } from '@/lib/store';
import { C, R, S } from '@/theme';

const PAGES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'favorite-border', title: 'Votre compagnon santé, en confiance', text: "Suivez votre cycle, votre grossesse ou votre récupération avec des informations claires, relues par des professionnels." },
  { icon: 'lock-outline', title: 'Vos données restent à vous', text: "Tout fonctionne sans compte et sans connexion. Vos données de santé restent sur votre téléphone, sauf si vous choisissez de les sauvegarder." },
  { icon: 'spa', title: 'Pour chaque étape de votre vie', text: 'Cycle, projet de conception, grossesse, après la naissance. Vous choisissez ce qui vous convient, et vous pouvez changer à tout moment.' },
];
/** E-02 — Bienvenue : trois pages au plus, passables. */
export default function Bienvenue() {
  const r = useRouter();
  const [i, setI] = useState(0);
  useEffect(() => { setState({ onbStep: 'bienvenue' }); }, []);
  const p = PAGES[i];
  const next = () => (i < PAGES.length - 1 ? setI(i + 1) : r.push('/onb/parcours' as never));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.primaryContainer }}>
      <View style={{ flex: 1, padding: S.page, justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Logo size={48} />
          <Btn label="Passer" kind="ghost" full={false} small onPress={() => r.push('/onb/parcours' as never)} />
        </View>
        <View style={{ alignItems: 'center', gap: S.xl }} accessibilityLiveRegion="polite">
          <View style={{ width: 140, height: 140, borderRadius: 70, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name={p.icon} size={64} color={C.primary} /></View>
          <T v="display" style={{ textAlign: 'center' }}>{p.title}</T>
          <T v="bodyLg" style={{ textAlign: 'center' }}>{p.text}</T>
          <View style={{ flexDirection: 'row', gap: 8 }} accessibilityLabel={`Page ${i + 1} sur ${PAGES.length}`}>
            {PAGES.map((_, k) => <View key={k} style={{ width: k === i ? 24 : 8, height: 8, borderRadius: R.full, backgroundColor: k === i ? C.navy : C.surface }} />)}
          </View>
        </View>
        <View style={{ gap: S.sm }}>
          <Btn label={i < PAGES.length - 1 ? 'Suivant' : 'Commencer'} onPress={next} />
          {i > 0 ? <Btn label="Précédent" kind="ghost" onPress={() => setI(i - 1)} /> : null}
          <Btn label="J'ai déjà un compte" kind="secondary" onPress={() => r.push('/auth/connexion' as never)} />
        </View>
      </View>
    </SafeAreaView>
  );
}
