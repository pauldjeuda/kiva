import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Group, Row, Screen } from '@/components/ui';
import { useApp } from '@/lib/store';

/** R-04 — Confidentialité : synthèse et accès aux contrôles. */
export default function Confidentialite() {
  const app = useApp();
  const r = useRouter();
  const go = (p: string) => () => r.push(p as never);
  return (
    <Screen title="Confidentialité" subtitle="Vous gardez le contrôle" backTo="/profil">
      <Banner icon="phone-android" tone="sage" text={app.account.mode === 'account' && app.consents.sync ? 'Sauvegarde chiffrée activée.' : 'Vos données restent sur ce téléphone.'} />
      <Group>
        <Row icon="tune" title="Mes consentements" onPress={go('/profil/consentements')} />
        <Row icon="lock-outline" title="Verrouillage et discrétion" sub={app.pinEnabled ? 'Code activé' : 'Désactivé'} onPress={go('/profil/securite')} />
        <Row icon="description" title="Politique de confidentialité" onPress={go('/profil/confidentialite-detail')} />
        <Row icon="download" title="Exporter mes données" onPress={go('/profil/export')} />
        <Row icon="delete-outline" danger title="Supprimer mes données" onPress={go('/profil/suppression')} last />
      </Group>
    </Screen>
  );
}
