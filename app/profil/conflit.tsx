import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Screen, T, useToast } from '@/components/ui';
import { pullNow, pushNow } from '@/lib/api';
import { setState } from '@/lib/store';

/** E-19 — Conflit de synchronisation : l'utilisatrice choisit quelle version garder. Rien n'est écrasé sans accord. */
export default function Conflit() {
  const r = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const done = (msg: string) => { setState({ conflict: false }); toast.show(msg); r.replace('/profil' as never); };
  return (
    <Screen title="Données différentes" subtitle="Choisissez la version à garder" backTo="/profil">
      <T v="body">Votre téléphone et votre compte contiennent des données différentes. Rien n'est écrasé sans votre accord.</T>
      <Btn label="Garder les données de ce téléphone" disabled={busy} onPress={async () => { setBusy(true); const x = await pushNow(true); setBusy(false); x === 'ok' ? done('Le compte a été mis à jour.') : done('Conservé sur ce téléphone. La sauvegarde reprendra avec le réseau.'); }} />
      <Btn label="Utiliser les données du compte" kind="secondary" disabled={busy} onPress={async () => { setBusy(true); const ok = await pullNow(); setBusy(false); ok ? done('Données du compte récupérées.') : toast.show('Impossible de récupérer le compte pour le moment.'); }} />
      <Banner icon="info-outline" text="Astuce : exportez vos données avant de choisir." />
    </Screen>
  );
}
