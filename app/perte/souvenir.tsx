import React, { useState } from 'react';
import { Banner, Btn, Empty, Field, Group, Row, Screen, Chip } from '@/components/ui';
import { fmtDateIso, todayIso } from '@/lib/cycle';
import { setState, uid, useApp } from '@/lib/store';

/** L-05 — Espace privé facultatif : notes que l'on peut effacer à tout moment. */
export default function Souvenir() {
  const app = useApp();
  const [text, setText] = useState('');
  return (
    <Screen title="Un espace pour moi" subtitle="Privé, facultatif" backTo="/parcours" bandTone="#E9E6F0">
      <Field label="Une pensée, un mot" value={text} onChangeText={setText} multiline placeholder="Rien n'est obligatoire." />
      <Btn label="Garder cette note" disabled={!text.trim()} onPress={() => { setState((s) => ({ memoryNotes: [{ id: uid(), date: todayIso(), text: text.trim() }, ...s.memoryNotes] })); setText(''); }} />
      {app.memoryNotes.length ? <Group>{app.memoryNotes.map((n, i) => <Row key={n.id} title={n.text} sub={fmtDateIso(n.date)} right={<Chip label="Effacer" onPress={() => setState((s) => ({ memoryNotes: s.memoryNotes.filter((x) => x.id !== n.id) }))} />} last={i === app.memoryNotes.length - 1} />)}</Group> : <Empty icon="edit" title="Aucune note" />}
      <Banner icon="lock-outline" text="Ces notes restent sur votre téléphone. Vous pouvez tout effacer en un geste." />
    </Screen>
  );
}
