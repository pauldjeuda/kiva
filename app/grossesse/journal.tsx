import React from 'react';
import { useRouter } from 'expo-router';
import { Btn, Empty, Group, Row, Screen, Tag } from '@/components/ui';
import { fmtDateIso } from '@/lib/cycle';
import { useApp } from '@/lib/store';

/** G-04 — Journal de grossesse (liste). */
export default function JournalPreg() {
  const app = useApp();
  const r = useRouter();
  const list = [...app.pregJournal].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Screen title="Journal de grossesse" subtitle="Tout est facultatif" backTo="/parcours" footer={<Btn label="Nouvelle entrée" icon="add" onPress={() => r.push('/grossesse/journal-entree' as never)} />}>
      {list.length === 0 ? <Empty icon="edit-note" title="Aucune entrée" text="Notez ce que vous ressentez quand vous le souhaitez." /> : (
        <Group>{list.map((e, i) => <Row key={e.id} title={fmtDateIso(e.date)} sub={[e.mood, e.symptoms.join(', '), e.note].filter(Boolean).join(' • ') || 'Entrée vide'} right={e.severe ? <Tag label="Sévère" tone="blush" /> : undefined} onPress={() => r.push(`/grossesse/journal-entree?id=${e.id}` as never)} last={i === list.length - 1} />)}</Group>
      )}
    </Screen>
  );
}
