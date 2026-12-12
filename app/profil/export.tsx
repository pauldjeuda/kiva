import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Screen, T, useToast } from '@/components/ui';
import { exportJson } from '@/lib/services';
import { getState } from '@/lib/store';

/** R-11 — Exporter mes données (JSON lisible, sans le code de verrouillage). */
export default function Export() {
  const r = useRouter();
  const toast = useToast();
  return (
    <Screen title="Exporter mes données" subtitle="Une copie lisible, à vous" backTo="/profil">
      <Card tone="sky"><T v="body">Vous recevez un fichier texte (JSON) avec tout ce que KIVA a enregistré sur ce téléphone. Le code de verrouillage n'est pas inclus.</T></Card>
      <Btn label="Exporter tout" icon="download" onPress={async () => { try { await exportJson(getState()); } catch { toast.show("L'export a échoué."); } }} />
      <Btn label="Rapport pour mon médecin (PDF)" kind="secondary" icon="picture-as-pdf" onPress={() => r.push('/rdv/rapport' as never)} />
      <Banner tone="warn" icon="warning-amber" text="Le fichier n'est pas chiffré : conservez-le ou partagez-le avec prudence." />
    </Screen>
  );
}
