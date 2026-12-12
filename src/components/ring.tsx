import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { CycleInfo } from '../lib/cycle';
import { T } from './ui';
import { C } from '../theme';

const polar = (cx: number, cy: number, r: number, deg: number) => { const a = ((deg - 90) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
const arc = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = polar(cx, cy, r, a0); const [x1, y1] = polar(cx, cy, r, a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};

/** Anneau du cycle (style suivi de cycle) : règles, fenêtre fertile estimée, ovulation, jour courant. Toujours des estimations. */
export function CycleRing({ info, size = 220, showFertile = true, title, sub }: { info: CycleInfo; size?: number; showFertile?: boolean; title: string; sub: string }) {
  const cx = size / 2, r = size / 2 - 16, len = info.cycleLength || 28;
  const deg = (day: number) => ((day - 1) / len) * 360;
  const per = deg(info.periodLength + 1);
  const ovDay = info.lastStart && info.ovulation ? Math.round((info.ovulation.getTime() - info.lastStart.getTime()) / 86400000) + 1 : len - 14;
  const cur = Math.min(len, Math.max(1, info.dayOfCycle ?? 1));
  const [dx, dy] = polar(cx, cx, r, deg(cur) + 180 / len);
  return (
    <View accessible accessibilityLabel={`${title}. ${sub}`} style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cx} r={r} stroke={C.outlineVariant} strokeWidth={14} fill="none" />
        <G>
          <Path d={arc(cx, cx, r, 0, Math.max(per, 8))} stroke={C.primary} strokeWidth={14} fill="none" strokeLinecap="round" />
          {showFertile ? <Path d={arc(cx, cx, r, deg(ovDay - 5), deg(ovDay + 1))} stroke="#7FA37F" strokeWidth={14} fill="none" strokeLinecap="round" /> : null}
        </G>
        <Circle cx={dx} cy={dy} r={11} fill={C.surface} stroke={C.navy} strokeWidth={4} />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center', paddingHorizontal: 40 }}>
        <T v="h1" style={{ textAlign: 'center' }}>{title}</T>
        <T v="small" style={{ textAlign: 'center' }}>{sub}</T>
      </View>
    </View>
  );
}

/** Bande des 7 jours : jour courant, règles (rouge), fertile (vert). */
export function WeekStrip({ days, onPress }: { days: { label: string; num: number; kind: string; today: boolean; iso: string }[]; onPress: (iso: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      {days.map((d) => (
        <View key={d.iso} accessible accessibilityRole="button" accessibilityLabel={`${d.label} ${d.num}${d.kind === 'period' ? ', règles' : d.kind === 'predicted' ? ', règles estimées' : d.kind === 'fertile' || d.kind === 'ovulation' ? ', fenêtre fertile estimée' : ''}`} onTouchEnd={() => onPress(d.iso)} style={{ alignItems: 'center', gap: 4, width: 42 }}>
          <T v="small">{d.label}</T>
          <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: d.kind === 'period' ? C.primary : d.kind === 'predicted' ? C.primaryContainer : d.kind === 'fertile' || d.kind === 'ovulation' ? C.sage : C.surface, borderWidth: d.today ? 2 : 1, borderColor: d.today ? C.navy : C.outlineVariant, borderStyle: d.kind === 'predicted' ? 'dashed' : 'solid' }}>
            <T v="label" style={{ color: d.kind === 'period' ? '#fff' : C.navy }}>{d.num}</T>
          </View>
        </View>
      ))}
    </View>
  );
}
