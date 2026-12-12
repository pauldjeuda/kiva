import React from 'react';
import { Banner, Chip, Group, Row, Screen, T } from '@/components/ui';
import { setState, useApp } from '@/lib/store';

/** R-08 — Appareils connectés (avec compte). */
export default function Appareils() {
  const app = useApp();
  return (
    <Screen title="Appareils" subtitle={app.account.mode === 'account' ? 'Connectés à votre compte' : 'Mode invité'} backTo="/profil">
      <Group>{app.devices.map((d, i) => <Row key={d.id} icon="smartphone" title={d.name} sub={d.last} right={d.current ? <T v="small">Cet appareil</T> : <Chip label="Déconnecter" onPress={() => setState((s) => ({ devices: s.devices.filter((x) => x.id !== d.id) }))} />} last={i === app.devices.length - 1} />)}</Group>
      {app.account.mode !== 'account' ? <Banner icon="info-outline" text="Sans compte, vos données ne quittent pas ce téléphone." /> : null}
    </Screen>
  );
}
