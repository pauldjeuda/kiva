import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Card, Icon, Screen, T } from '@/components/ui';
import { FAQ } from '@/lib/content';
import { C, S } from '@/theme';

/** B-09 — FAQ. */
export default function Faq() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Screen title="Questions fréquentes" subtitle="Réponses simples, hors ligne" backTo="/explorer">
      {FAQ.map((f, i) => (
        <Card key={f.q}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} accessibilityLabel={f.q} onPress={() => setOpen(open === i ? null : i)} style={{ flexDirection: 'row', gap: S.md, alignItems: 'center' }}>
            <T v="title" style={{ flex: 1, fontSize: 16 }}>{f.q}</T><Icon name={open === i ? 'expand-less' : 'expand-more'} color={C.outline} />
          </Pressable>
          {open === i ? <T v="body">{f.a}</T> : null}
        </Card>
      ))}
    </Screen>
  );
}
