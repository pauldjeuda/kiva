import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Confirm, DateField, Screen, T } from '@/components/ui';
import { todayIso } from '@/lib/cycle';
import { setState, switchParcours } from '@/lib/store';

/** G-12 — Assistant de fin de grossesse : naissance → post-partum ; perte → espace dédié ; arrêt du suivi. */
export default function Fin() {
  const r = useRouter();
  const [birth, setBirth] = useState<string | null>(todayIso());
  const [step, setStep] = useState<'choose' | 'naissance'>('choose');
  const [stop, setStop] = useState(false);
  return (
    <Screen title="Ma grossesse se termine" subtitle="Dites-nous ce qui correspond. Vos données sont conservées." backTo="/parcours">
      {step === 'choose' ? (
        <>
          <Card tone="sage" onPress={() => setStep('naissance')} label="Mon bébé est né"><T v="title">Mon bébé est né</T><T v="muted">Passer au suivi après la naissance.</T></Card>
          <Card tone="container" onPress={() => { switchParcours('perte', { perte: { formulation: 'Ma grossesse s\'est terminée', date: todayIso(), hide: false, stopReminders: true, keep: null, souvenirOn: false, hiddenThemes: [] } }); r.replace('/perte' as never); }} label="Ma grossesse s'est terminée autrement"><T v="title">Ma grossesse s'est terminée autrement</T><T v="muted">Un espace calme, sans pression. Les rappels de grossesse sont arrêtés.</T></Card>
          <Card onPress={() => setStop(true)} label="Arrêter le suivi"><T v="title">Arrêter le suivi de grossesse</T><T v="muted">Retour au suivi du cycle.</T></Card>
        </>
      ) : (
        <>
          <DateField label="Date de naissance" value={birth} onChange={setBirth} max={todayIso()} />
          <Btn label="Continuer" disabled={!birth} onPress={() => { switchParcours('postpartum', { pp: { birthDate: birth, mode: null, feeding: null, hiddenAxes: [] } }); r.replace('/parcours' as never); }} />
          <Banner icon="favorite-border" text="Félicitations. Prenez soin de vous : le repos compte autant que le reste." />
        </>
      )}
      <Confirm open={stop} onClose={() => setStop(false)} title="Arrêter le suivi ?" text="Vos données de grossesse sont conservées sur votre téléphone ; vous pouvez les supprimer dans Profil." confirmLabel="Arrêter" onConfirm={() => { switchParcours('cycle'); setState({}); r.replace('/parcours' as never); }} />
    </Screen>
  );
}
