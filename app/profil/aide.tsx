import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { Banner, Card, Confirm, Group, Row, Screen, T, useToast } from '@/components/ui';
import { loadDemo, useApp } from '@/lib/store';

/** R-14 — Aide et à propos. */
export default function AideAPropos() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [demo, setDemo] = useState(false);
  return (
    <Screen title="Aide et à propos" backTo="/profil">
      <Group>
        <Row icon="quiz" title="Questions fréquentes" onPress={() => r.push('/faq' as never)} />
        <Row icon="health-and-safety" title="Ressources et urgences" onPress={() => r.push('/aide' as never)} />
        <Row icon="description" title="Politique de confidentialité" onPress={() => r.push('/profil/confidentialite-detail' as never)} last />
      </Group>
      <Card tone="container"><T v="title">À propos de KIVA</T><T v="body">Version {Constants.expoConfig?.version ?? '0.1'}. KIVA informe et accompagne ; elle ne pose aucun diagnostic et ne remplace pas un professionnel de santé.</T></Card>
      <Banner tone="warn" icon="warning-amber" text="Version de démonstration : contenus de santé en brouillon éditorial, numéros d'urgence à vérifier." />
      <Group><Row icon="science" title="Charger des données d'exemple" sub="Remplace vos données par un jeu de démonstration" onPress={() => setDemo(true)} last /></Group>
      <Confirm open={demo} onClose={() => setDemo(false)} danger title="Charger les données d'exemple ?" text="Vos données actuelles seront remplacées." confirmLabel="Charger" onConfirm={() => { loadDemo(app.parcours === 'explorer' ? 'cycle' : app.parcours); toast.show("Données d'exemple chargées."); r.replace('/accueil' as never); }} />
    </Screen>
  );
}
