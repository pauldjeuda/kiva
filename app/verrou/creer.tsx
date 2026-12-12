import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { PinPad } from '@/components/pin';
import { Btn, Card, Screen, Switch, T, useToast } from '@/components/ui';
import { biometricAvailable, rescheduleReminders, storePin } from '@/lib/services';
import { setState } from '@/lib/store';
import { S } from '@/theme';

/** E-16 — Création du verrou (code + biométrie facultative). */
export default function CreerVerrou() {
  const { onb } = useLocalSearchParams<{ onb?: string }>();
  const r = useRouter();
  const toast = useToast();
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [bio, setBio] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const finish = () => { if (onb) { setState({ onboarded: true, onbStep: 'done' }); rescheduleReminders(); r.replace('/accueil' as never); } else r.back(); };
  const submit = async () => {
    if (!first) { setFirst(pin); setPin(''); setErr(null); return; }
    if (pin !== first) { setErr('Les deux codes ne correspondent pas. Recommencez.'); setFirst(null); setPin(''); return; }
    await storePin(pin);
    setState({ biometric: bio && (await biometricAvailable()) });
    toast.show('Verrou activé.');
    finish();
  };
  return (
    <Screen title="Protéger l'accès" subtitle={first ? 'Confirmez votre code' : 'Choisissez un code de 4 à 6 chiffres'} tag={onb ? 'Dernière étape' : undefined} footer={<Btn label={onb ? 'Plus tard' : 'Annuler'} kind="ghost" onPress={finish} />}>
      <PinPad value={pin} onChange={(v) => { setPin(v); setErr(null); }} onSubmit={submit} />
      {err ? <T v="label" style={{ color: '#BA1A1A', textAlign: 'center' }} accessibilityLiveRegion="assertive">{err}</T> : null}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
          <View style={{ flex: 1 }}><T v="title">Empreinte ou visage</T><T v="muted" style={{ fontSize: 14 }}>Si votre téléphone le permet, en plus du code.</T></View>
          <Switch value={bio} onChange={setBio} label="Utiliser la biométrie" />
        </View>
      </Card>
      <T v="small" style={{ textAlign: 'center' }}>Attention : sans compte, un code oublié ne peut pas être récupéré. Vous devrez alors effacer les données de cet appareil.</T>
    </Screen>
  );
}
