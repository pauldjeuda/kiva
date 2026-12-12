import React from 'react';
import { useRouter } from 'expo-router';
import { OnbScreen } from '@/components/onb';
import { Btn, Card, Icon, T } from '@/components/ui';
import { useStore } from '@/lib/store';
import { C } from '@/theme';

/** E-11 — Continuer sans compte ou créer un compte. */
export default function CompteChoix() {
  const r = useRouter();
  const minor = useStore((s) => s.ageBand === 'minor');
  return (
    <OnbScreen step="compte" n={6} title="Sauvegarder votre suivi ?" subtitle="Vous pouvez tout faire sans compte." footer={<>
      <Btn label="Continuer sans compte" onPress={() => r.push('/verrou/creer?onb=1' as never)} />
      {!minor ? <Btn label="Créer un compte" kind="secondary" onPress={() => r.push('/auth/inscription?onb=1' as never)} /> : null}
      <Btn label="J'ai déjà un compte" kind="ghost" onPress={() => r.push('/auth/connexion?onb=1' as never)} />
    </>}>
      <Card tone="sage"><Icon name="phone-android" color={C.primary} /><T v="title">Mode invité</T><T v="body">Tout fonctionne sur ce téléphone. Si vous le perdez, les données sont perdues.</T></Card>
      {!minor ? <Card tone="sky"><Icon name="cloud-done" color={C.primary} /><T v="title">Avec un compte</T><T v="body">Sauvegarde chiffrée optionnelle, changement de téléphone sans perte. Vous décidez de ce qui est synchronisé.</T></Card> : <T v="muted">Le compte n'est pas disponible pour les moins de 18 ans : le mode invité reste complet.</T>}
    </OnbScreen>
  );
}
