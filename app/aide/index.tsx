import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Group, Row, Screen } from '@/components/ui';

/** U-05 — Hub d'aide. */
export default function Aide() {
  const r = useRouter();
  const go = (p: string) => () => r.push(p as never);
  return (
    <Screen title="Aide" subtitle="Des ressources fiables" backTo="/profil">
      <Banner tone="warn" icon="warning-amber" text="En cas d'urgence, appelez les secours sans attendre." action={{ label: 'Signes d\'alerte', onPress: go('/alerte') }} />
      <Group>
        <Row icon="call" title="Ressources et numéros" onPress={go('/aide/ressources')} />
        <Row icon="person-add-alt" title="Ma personne de confiance" onPress={go('/aide/confiance')} />
        <Row icon="shield" title="Violences et sécurité" onPress={go('/aide/violences')} />
        <Row icon="quiz" title="Questions fréquentes" onPress={go('/faq')} last />
      </Group>
    </Screen>
  );
}
