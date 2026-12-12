import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Logo } from '@/components/brand';
import { T } from '@/components/ui';
import { getState } from '@/lib/store';
import { C, S } from '@/theme';

/** E-01 — Splash : court, jamais bloquant (les écrans sont locaux). */
export default function Splash() {
  const r = useRouter();
  useEffect(() => {
    const t = setTimeout(() => {
      const s = getState();
      if (s.pinEnabled && s.locked) r.replace('/verrou/deverrouiller' as never);
      else if (s.onboarded) r.replace('/accueil' as never);
      else r.replace((s.onbStep && s.onbStep !== 'splash' ? `/onb/${s.onbStep}` : '/onb/bienvenue') as never);
    }, 900);
    return () => clearTimeout(t);
  }, [r]);
  return (
    <View style={{ flex: 1, backgroundColor: C.primaryContainer, alignItems: 'center', justifyContent: 'center', gap: S.lg }}>
      <Logo size={96} />
      <T v="display">KIVA</T>
      <T v="body">Votre compagnon santé, en confiance</T>
    </View>
  );
}
