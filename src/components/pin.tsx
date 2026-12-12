import React from 'react';
import { Pressable, View } from 'react-native';
import { Icon, T } from './ui';
import { C, R, S } from '../theme';

export function PinPad({ value, onChange, length = 6, minLength = 4, onSubmit }: { value: string; onChange: (v: string) => void; length?: number; minLength?: number; onSubmit?: () => void }) {
  const press = (d: string) => value.length < length && onChange(value + d);
  const Key = ({ k }: { k: string }) => (
    <Pressable accessibilityRole="button" accessibilityLabel={k === 'del' ? 'Effacer' : k === 'ok' ? 'Valider' : k} onPress={() => (k === 'del' ? onChange(value.slice(0, -1)) : k === 'ok' ? value.length >= minLength && onSubmit?.() : press(k))}
      style={({ pressed }) => ({ width: 76, height: 64, borderRadius: R.lg, backgroundColor: k === 'ok' ? (value.length >= minLength ? C.primary : C.surfaceContainer) : C.surface, borderWidth: 1, borderColor: C.outlineVariant, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      {k === 'del' ? <Icon name="backspace" /> : k === 'ok' ? <Icon name="check" color={value.length >= minLength ? '#fff' : C.outline} /> : <T v="h1">{k}</T>}
    </Pressable>
  );
  return (
    <View style={{ alignItems: 'center', gap: S.xl }}>
      <View accessibilityLabel={`${value.length} chiffres saisis`} style={{ flexDirection: 'row', gap: S.md, minHeight: 20 }}>
        {Array.from({ length }).map((_, i) => <View key={i} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: i < value.length ? C.navy : C.outlineVariant }} />)}
      </View>
      <View style={{ gap: S.md }}>
        {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['del', '0', 'ok']].map((row, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: S.md }}>{row.map((k) => <Key key={k} k={k} />)}</View>
        ))}
      </View>
    </View>
  );
}
