import React, { useCallback, useEffect } from 'react';
import { Banner, Chip, Group, Row, Screen, T } from '@/components/ui';
import * as api from '@/lib/api';
import { setState, useApp } from '@/lib/store';

/** R-08 — Appareils connectés (avec compte) : liste réelle des sessions du serveur. */
export default function Appareils() {
  const app = useApp();
  const load = useCallback(async () => { if (api.apiConfigured() && app.account.mode === 'account') { try { setState({ devices: await api.listDevices() }); } catch { /* garde la liste locale */ } } }, [app.account.mode]);
  useEffect(() => { load(); }, [load]);
  return (
    <Screen title="Appareils" subtitle={app.account.mode === 'account' ? 'Connectés à votre compte' : 'Mode invité'} backTo="/profil">
      <Group>{app.devices.map((d, i) => <Row key={d.id} icon="smartphone" title={d.name} sub={d.last} right={d.current ? <T v="small">Cet appareil</T> : <Chip label="Déconnecter" onPress={async () => { if (api.apiConfigured()) await api.revokeDevice(d.id).catch(() => undefined); setState((s) => ({ devices: s.devices.filter((x) => x.id !== d.id) })); }} />} last={i === app.devices.length - 1} />)}</Group>
      {app.account.mode !== 'account' ? <Banner icon="info-outline" text="Sans compte, vos données ne quittent pas ce téléphone." /> : null}
    </Screen>
  );
}
