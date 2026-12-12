import React from 'react';
import { useRouter } from 'expo-router';
import { DatationForm } from '@/components/datation';
import { Screen } from '@/components/ui';
import { switchParcours, getState } from '@/lib/store';

/** G-01 — Configuration et datation ; G-11 — changement de date (même formulaire avec confirmation). */
export default function Datation() {
  const r = useRouter();
  const existing = !!getState().pregnancy;
  return (
    <Screen title={existing ? 'Changer la date de référence' : 'Dater ma grossesse'} subtitle="Une seule date de référence" backTo="/parcours">
      <DatationForm submitLabel="Enregistrer" onDone={() => { if (getState().parcours !== 'grossesse') switchParcours('grossesse'); r.replace('/parcours' as never); }} />
    </Screen>
  );
}
