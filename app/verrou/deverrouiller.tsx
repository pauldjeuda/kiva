import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Logo } from '@/components/brand';
import { PinPad } from '@/components/pin';
import { Btn, Confirm, T, useToast } from '@/components/ui';
import { biometricAuth, checkPin } from '@/lib/services';
import { getState, resetAll, setState } from '@/lib/store';
import { C, S } from '@/theme';
import { SafeAreaView } from 'react-native-safe-area-context';

/** E-17 — Déverrouillage. L'accès aux signes d'alerte reste possible sans code. */
export default function Deverrouiller() {
  const r = useRouter();
  const toast = useToast();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [forgot, setForgot] = useState(false);
  const fails = useRef(0);
  const unlock = () => { setState({ locked: false }); r.replace('/accueil' as never); };
  useEffect(() => { if (getState().biometric) biometricAuth().then((ok) => ok && unlock()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const submit = async () => {
    if (wait > 0) return;
    if (await checkPin(pin)) { unlock(); return; }
    fails.current += 1; setPin('');
    if (fails.current >= 5) { setWait(30); fails.current = 0; setErr('Trop d\'essais. Patientez 30 secondes.'); } else setErr('Code incorrect. Réessayez.');
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.primaryContainer }}>
      <View style={{ flex: 1, padding: S.page, alignItems: 'center', justifyContent: 'space-between', gap: S.xl }}>
        <View style={{ alignItems: 'center', gap: S.md, marginTop: S.xl }}>
          <Logo size={64} />
          <T v="display" accessibilityRole="header">Espace protégé</T>
          <T v="body">Entrez votre code</T>
        </View>
        <PinPad value={pin} onChange={(v) => { setPin(v); setErr(null); }} onSubmit={submit} />
        <View style={{ alignItems: 'center', gap: S.sm, alignSelf: 'stretch' }}>
          {err || wait ? <T v="label" style={{ color: C.error }} accessibilityLiveRegion="assertive">{wait ? `Patientez ${wait} s` : err}</T> : null}
          <Btn label="Code oublié ?" kind="ghost" onPress={() => setForgot(true)} />
          <Btn label="J'ai besoin d'aide maintenant" kind="secondary" icon="health-and-safety" onPress={() => r.push('/alerte' as never)} />
        </View>
      </View>
      <Confirm open={forgot} onClose={() => setForgot(false)} danger title="Code oublié" confirmLabel="Effacer les données de cet appareil" cancelLabel="Retour"
        text="Pour protéger votre vie privée, le code ne peut pas être récupéré. Vous pouvez effacer toutes les données de cet appareil et repartir de zéro. Si vous aviez un compte avec sauvegarde, vous pourrez les retrouver en vous reconnectant."
        onConfirm={() => { resetAll(); toast.show('Données effacées de cet appareil.'); r.replace('/onb/bienvenue' as never); }} />
    </SafeAreaView>
  );
}
