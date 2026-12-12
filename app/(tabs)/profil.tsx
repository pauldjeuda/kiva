import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, Card, Group, Row, Screen, T, Tag } from '@/components/ui';
import { PARCOURS_LABEL } from '@/lib/nav';
import { setState, useApp } from '@/lib/store';
import * as api from '@/lib/api';
import { S } from '@/theme';

/** R-01 — Profil : point d'entrée de tous les réglages. */
export default function Profil() {
  const app = useApp();
  const r = useRouter();
  const go = (p: string) => () => r.push(p as never);
  const minor = app.ageBand === 'minor';
  return (
    <Screen title="Profil" subtitle={app.name || 'Mon espace'} back={false} tag={app.account.mode === 'account' ? 'Compte' : 'Invité'}>
      {app.sessionExpired ? <Banner tone="warn" icon="lock-clock" text="Votre session a expiré. Reconnectez-vous pour reprendre la sauvegarde." action={{ label: 'Se reconnecter', onPress: go('/auth/connexion') }} /> : null}
      {app.conflict ? <Banner tone="warn" icon="sync-problem" text="Les données de ce téléphone et de votre compte diffèrent." action={{ label: 'Résoudre', onPress: go('/profil/conflit') }} /> : null}
      <Card tone="blush"><T v="small">PARCOURS ACTUEL</T><T v="title">{PARCOURS_LABEL[app.parcours]}</T></Card>
      <Group>
        <Row icon="person-outline" title="Mes informations" onPress={go('/profil/edition')} />
        <Row icon="alt-route" title="Changer de parcours" onPress={go('/profil/parcours')} />
        <Row icon="history" title="Historique des parcours" onPress={go('/profil/historique-parcours')} last />
      </Group>
      <Group>
        <Row icon="notifications-none" title="Notifications et rappels" onPress={go('/rdv/rappels')} />
        <Row icon="event" title="Rendez-vous" onPress={go('/rdv')} />
        <Row icon="favorite-border" title="Mes favoris" onPress={go('/profil/favoris')} last />
      </Group>
      <Group>
        <Row icon="shield" title="Confidentialité" onPress={go('/profil/confidentialite')} />
        <Row icon="lock-outline" title="Sécurité et verrouillage" onPress={go('/profil/securite')} />
        {!minor ? <Row icon="devices" title="Appareils" onPress={go('/profil/appareils')} /> : null}
        <Row icon="download" title="Exporter mes données" onPress={go('/profil/export')} />
        <Row icon="language" title="Langue et affichage" onPress={go('/profil/langue')} last />
      </Group>
      <Group>
        <Row icon="help-outline" title="Aide et à propos" onPress={go('/profil/aide')} />
        <Row icon="health-and-safety" title="Ressources et urgences" onPress={go('/aide')} />
        {app.account.mode === 'account' ? <Row icon="logout" title="Me déconnecter" sub="Vos données restent sur ce téléphone" onPress={async () => { await api.logout(); setState({ account: { mode: 'guest', identifier: null, verified: false, syncPending: false }, consents: { ...app.consents, sync: false } }); }} /> : <Row icon="login" title="Créer un compte ou me connecter" onPress={go('/auth/connexion')} />}
        <Row icon="delete-outline" danger title="Supprimer mes données ou mon compte" onPress={go('/profil/suppression')} last />
      </Group>
      <View style={{ height: S.lg }} />
    </Screen>
  );
}
