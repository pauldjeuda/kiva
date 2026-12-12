import React from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, T, Tag } from './ui';
import { call } from '../lib/services';
import { KIND_LABEL, Resource, RESOURCES } from '../lib/health';
import { useApp } from '../lib/store';
import { S } from '../theme';

/** Sortie rapide discrète : quitte l'application (Android) ou revient à un écran neutre. */
export function QuickExit() {
  const r = useRouter();
  return <Btn label="Quitter rapidement" icon="exit-to-app" kind="dark" small onPress={() => { if (Platform.OS === 'android') BackHandler.exitApp(); else r.replace('/accueil' as never); }} />;
}
export function ResourceCard({ res }: { res: Resource }) {
  return (
    <Card>
      <Tag label={KIND_LABEL[res.kind]} tone={res.kind === 'urgence' ? 'blush' : 'sky'} />
      <T v="title">{res.name}</T>
      <T v="small">{res.zone} • {res.hours} • vérifié : {res.verified}</T>
      {res.phone ? <Btn label={`Appeler le ${res.phone}`} icon="call" onPress={() => call(res.phone)} /> : <T v="muted">Renseignez ici la structure la plus proche (Personne de confiance et ressources).</T>}
    </Card>
  );
}
export function TrustedCall() {
  const app = useApp(); const r = useRouter();
  return app.trusted ? <Btn label={`Appeler ${app.trusted.name}`} icon="person" kind="secondary" onPress={() => call(app.trusted!.phone)} /> : <Btn label="Ajouter une personne de confiance" icon="person-add" kind="secondary" onPress={() => r.push('/aide/confiance' as never)} />;
}
export const ALL_RES = RESOURCES;
export const Stack = ({ children }: { children: React.ReactNode }) => <View style={{ gap: S.md }}>{children}</View>;
