import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { PinPad } from '@/components/pin';
import { Btn, Card, Screen, Sheet, T, useToast } from '@/components/ui';
import { apiMigrate, apiVerifyCode, apiRequestCode } from '@/lib/services';
import { getState, setState } from '@/lib/store';

/** E-13 — Code de vérification, puis E-18 migration du mode invité vers le compte. */
export default function Code() {
  const { id, onb } = useLocalSearchParams<{ id?: string; onb?: string }>();
  const r = useRouter();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [migr, setMigr] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasData = () => { const s = getState(); return s.periodDays.length > 0 || Object.keys(s.journal).length > 0 || !!s.pregnancy || s.rdvs.length > 0; };
  const end = () => r.replace((onb ? '/verrou/creer?onb=1' : '/profil') as never);
  const verify = async () => {
    setBusy(true); const ok = await apiVerifyCode(code); setBusy(false);
    if (!ok) { setErr('Code incorrect. Vérifiez et réessayez.'); setCode(''); return; }
    setState({ account: { mode: 'account', identifier: id ?? null, verified: true, syncPending: false } });
    if (hasData()) setMigr(true); else end();
  };
  return (
    <Screen title="Vérification" subtitle={`Code envoyé à ${id ?? 'votre contact'}`}>
      <PinPad value={code} onChange={(v) => { setCode(v); setErr(null); }} length={6} minLength={6} onSubmit={verify} />
      {err ? <T v="label" style={{ color: '#BA1A1A', textAlign: 'center' }} accessibilityLiveRegion="assertive">{err}</T> : null}
      <Btn label={busy ? 'Vérification…' : 'Valider'} disabled={code.length < 6 || busy} onPress={verify} />
      <Btn label="Renvoyer le code" kind="ghost" onPress={async () => { await apiRequestCode(id ?? ''); toast.show('Un nouveau code a été envoyé.'); }} />
      <Sheet open={migr} onClose={() => { setMigr(false); end(); }} title="Transférer vos données ?" footer={<>
        <Btn label="Tout transférer" onPress={async () => { await apiMigrate(); setState({ consents: { ...getState().consents, sync: true } }); toast.show('Données sauvegardées sur votre compte.'); setMigr(false); end(); }} />
        <Btn label="Garder sur cet appareil" kind="secondary" onPress={() => { setMigr(false); end(); }} /></>}>
        <T v="bodyLg">Vous avez déjà des données sur ce téléphone. Voulez-vous les ajouter à votre compte pour les retrouver sur un autre appareil ?</T>
        <Card tone="sky"><T v="body">Vous pourrez changer d'avis à tout moment dans Profil &gt; Confidentialité.</T></Card>
      </Sheet>
    </Screen>
  );
}
