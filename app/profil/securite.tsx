import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, Chip, Chips, Confirm, Group, Row, Screen, Switch, T, useToast } from '@/components/ui';
import { biometricAvailable, rescheduleReminders } from '@/lib/services';
import { setState, useApp } from '@/lib/store';
import { S } from '@/theme';

/** R-07 — Sécurité : code, biométrie, aperçu masqué, délai, mode discret. */
export default function Securite() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [bio, setBio] = useState(false);
  const [off, setOff] = useState(false);
  useEffect(() => { biometricAvailable().then(setBio); }, []);
  return (
    <Screen title="Sécurité et discrétion" backTo="/profil">
      <Group>
        <Row icon="lock-outline" title="Code de verrouillage" sub={app.pinEnabled ? 'Activé' : 'Désactivé'} right={<Switch value={app.pinEnabled} onChange={(v) => (v ? r.push('/verrou/creer' as never) : setOff(true))} label="Code de verrouillage" />} />
        {app.pinEnabled ? <>
          <Row icon="lock-reset" title="Changer le code" onPress={() => r.push('/verrou/creer' as never)} />
          {bio ? <Row icon="fingerprint" title="Empreinte ou visage" right={<Switch value={app.biometric} onChange={(v) => setState({ biometric: v })} label="Biométrie" />} /> : null}
        </> : null}
        <Row icon="visibility-off" title="Masquer l'aperçu des notifications" right={<Switch value={app.hidePreview} onChange={(v) => { setState({ hidePreview: v }); setTimeout(() => rescheduleReminders(), 50); }} label="Masquer l'aperçu" />} />
        <Row icon="spa" title="Mode discret" sub="Libellés neutres, icônes sobres" right={<Switch value={app.discreet} onChange={(v) => { setState({ discreet: v }); toast.show(v ? 'Mode discret activé.' : 'Mode discret désactivé.'); }} label="Mode discret" />} last />
      </Group>
      {app.pinEnabled ? <View style={{ gap: S.sm }}><T v="title">Verrouiller après</T><Chips>{([[0, 'Immédiatement'], [1, '1 minute'], [5, '5 minutes']] as const).map(([v, l]) => <Chip key={v} label={l} on={app.lockDelay === v} onPress={() => setState({ lockDelay: v })} />)}</Chips></View> : <Banner icon="info-outline" text="Sans code, toute personne qui prend votre téléphone peut ouvrir KIVA." tone="warn" />}
      <Confirm open={off} onClose={() => setOff(false)} title="Désactiver le code ?" text="L'application s'ouvrira sans code." confirmLabel="Désactiver" onConfirm={() => { setState({ pinEnabled: false, pin: null, biometric: false }); toast.show('Code désactivé.'); }} />
    </Screen>
  );
}
