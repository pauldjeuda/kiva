import React from 'react';
import { useRouter } from 'expo-router';
import { Group, Row, Screen, Tag } from '@/components/ui';
import { pregInfo } from '@/lib/derive';
import { WEEK_RANGE, trimester } from '@/lib/health';
import { useApp } from '@/lib/store';

/** G-02 — Liste semaine par semaine. */
export default function Semaines() {
  const app = useApp();
  const r = useRouter();
  const cur = pregInfo(app)?.saWeeks;
  const weeks = Array.from({ length: WEEK_RANGE.max - WEEK_RANGE.min + 1 }, (_, i) => i + WEEK_RANGE.min);
  return (
    <Screen title="Semaine par semaine" subtitle="De 4 à 41 SA" backTo="/parcours">
      <Group>{weeks.map((w, i) => <Row key={w} title={`${w} SA`} sub={`Trimestre ${trimester(w)}`} right={cur === w ? <Tag label="Cette semaine" tone="sage" /> : undefined} onPress={() => r.push(`/grossesse/fiche/${w}` as never)} last={i === weeks.length - 1} />)}</Group>
    </Screen>
  );
}
