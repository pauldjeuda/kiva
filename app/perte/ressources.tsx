import React from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Screen } from '@/components/ui';
import { ResourceCard, Stack, TrustedCall } from '@/components/help';
import { RESOURCES } from '@/lib/health';

/** L-04 — Être écoutée (ressources de soutien). */
export default function PerteRessources() {
  const r = useRouter();
  return (
    <Screen title="Être écoutée" subtitle="Vous pouvez en parler" backTo="/parcours" bandTone="#E9E6F0">
      <Stack>
        <TrustedCall />
        {RESOURCES.filter((x) => x.kind === 'ecoute' || x.kind === 'asso').map((x) => <ResourceCard key={x.id} res={x} />)}
      </Stack>
      <Banner tone="warn" text="Numéros de démonstration : à vérifier avant diffusion." icon="warning-amber" />
      <Btn label="Toutes les ressources" kind="secondary" onPress={() => r.push('/aide/ressources' as never)} />
    </Screen>
  );
}
