import React from 'react';
import { useRouter } from 'expo-router';
import { Group, Row, Screen, Switch } from '@/components/ui';
import { PERTE_THEMES } from '@/lib/health';
import { setState, switchParcours, useApp } from '@/lib/store';
import { T } from '@/components/ui';

/** L-02 — Mes options. */
export default function Options() {
  const app = useApp();
  const r = useRouter();
  const p = app.perte;
  const up = (patch: Partial<NonNullable<typeof p>>) => p && setState({ perte: { ...p, ...patch } });
  if (!p) return <Screen title="Mes options" backTo="/parcours"><T v="body">Aucun espace configuré.</T></Screen>;
  return (
    <Screen title="Mes options" subtitle="Tout est modifiable" backTo="/parcours" bandTone="#E9E6F0">
      <Group>
        <Row title="Arrêter les rappels" sub="Plus aucun rappel lié à la grossesse" right={<Switch value={p.stopReminders} onChange={(v) => up({ stopReminders: v })} label="Arrêter les rappels" />} />
        <Row title="Masquer cet espace en mode discret" right={<Switch value={p.hide} onChange={(v) => up({ hide: v })} label="Masquer l'espace" />} />
        <Row title="Activer « Un espace pour moi »" sub="Notes privées" right={<Switch value={p.souvenirOn} onChange={(v) => up({ souvenirOn: v })} label="Activer l'espace personnel" />} last />
      </Group>
      <T v="title">Thèmes affichés</T>
      <Group>{PERTE_THEMES.map((t, i) => <Row key={t.id} title={t.title} right={<Switch value={!p.hiddenThemes.includes(t.id)} onChange={(v) => up({ hiddenThemes: v ? p.hiddenThemes.filter((x) => x !== t.id) : [...p.hiddenThemes, t.id] })} label={t.title} />} last={i === PERTE_THEMES.length - 1} />)}</Group>
      <Group>
        <Row icon="autorenew" title="Reprendre le suivi du cycle" onPress={() => { switchParcours('cycle'); r.replace('/cycle' as never); }} />
        <Row icon="delete-outline" danger title="Tout effacer en un geste" onPress={() => r.push('/perte/effacer' as never)} last />
      </Group>
    </Screen>
  );
}
