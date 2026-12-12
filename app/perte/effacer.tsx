import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Confirm, Screen, T, useToast } from '@/components/ui';
import { eraseSensitive } from '@/lib/actions';
import { setState, switchParcours } from '@/lib/store';

/** L-06 — Effacer en un geste : données de grossesse et espace personnel, sans justification. */
export default function Effacer() {
  const r = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <Screen title="Tout effacer" subtitle="Sans question, sans délai" backTo="/perte/options" bandTone="#E9E6F0">
      <T v="body">Cela efface de ce téléphone la grossesse, le journal, les rendez-vous, les notes et cet espace. Votre cycle et vos réglages restent.</T>
      <Banner tone="warn" text="Cette action est définitive." />
      <Btn label="Effacer maintenant" kind="danger" onPress={() => setOpen(true)} />
      <Btn label="Je garde tout" kind="secondary" onPress={() => r.back()} />
      <Confirm open={open} onClose={() => setOpen(false)} danger title="Tout effacer ?" text="Rien ne pourra être récupéré." confirmLabel="Effacer" onConfirm={() => { eraseSensitive('grossesse'); setState({ perte: null, pp: null }); switchParcours('cycle'); toast.show('C\'est fait.'); r.replace('/accueil' as never); }} />
    </Screen>
  );
}
