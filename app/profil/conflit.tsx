import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Screen, T } from '@/components/ui';
import { setState } from '@/lib/store';

/** E-19 — Conflit de synchronisation : l'utilisatrice choisit. */
export default function Conflit() {
  const r = useRouter();
  const done = () => { setState({ conflict: false }); r.replace('/profil' as never); };
  return (
    <Screen title="Données différentes" subtitle="Choisissez la version à garder" backTo="/profil">
      <T v="body">Votre téléphone et votre compte contiennent des données différentes. Rien n'est écrasé sans votre accord.</T>
      <Btn label="Garder les données de ce téléphone" onPress={done} />
      <Btn label="Utiliser les données du compte" kind="secondary" onPress={done} />
      <Banner icon="info-outline" text="Astuce : exportez vos données avant de choisir." />
    </Screen>
  );
}
