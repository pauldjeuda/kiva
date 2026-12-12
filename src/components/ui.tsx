import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Modal as RNModal, Platform, Pressable, ScrollView, StyleSheet, Switch as RNSwitch,
  Text as RNText, TextInput, TextStyle, View, ViewStyle, AccessibilityRole,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter, usePathname } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, R, S, TYPE, Variant } from '../theme';
import { useStore } from '../lib/store';

export type IconName = React.ComponentProps<typeof MaterialIcons>['name'];
export const Icon = ({ name, size = 22, color = C.navy }: { name: IconName; size?: number; color?: string }) => (
  <MaterialIcons name={name} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" />
);

/** Texte : respecte la taille de texte agrandie des préférences. */
export function T({ v = 'body', style, children, ...rest }: { v?: Variant; style?: TextStyle | TextStyle[]; children?: React.ReactNode } & React.ComponentProps<typeof RNText>) {
  const large = useStore((s) => s.largeText);
  const base = TYPE[v] as TextStyle;
  const scale = large ? 1.15 : 1;
  return (
    <RNText {...rest} style={[base, { fontSize: (base.fontSize ?? 15) * scale, lineHeight: (base.lineHeight ?? 22) * scale }, style as TextStyle]}>
      {children}
    </RNText>
  );
}

export const Gap = ({ h = S.lg }: { h?: number }) => <View style={{ height: h }} />;

type BtnKind = 'primary' | 'secondary' | 'danger' | 'ghost' | 'dark';
export function Btn({ label, onPress, kind = 'primary', icon, disabled, full = true, small }: { label: string; onPress?: () => void; kind?: BtnKind; icon?: IconName; disabled?: boolean; full?: boolean; small?: boolean }) {
  const bg = { primary: C.primary, secondary: C.surface, danger: C.error, ghost: 'transparent', dark: C.navy }[kind];
  const fg = { primary: C.onPrimary, secondary: C.navy, danger: C.onError, ghost: C.navy, dark: '#fff' }[kind];
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{
        minHeight: small ? 44 : 52, paddingHorizontal: S.xl, borderRadius: R.full, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: S.sm,
        borderWidth: kind === 'secondary' ? 1 : 0, borderColor: C.outlineVariant, opacity: disabled ? 0.45 : pressed ? 0.85 : 1, alignSelf: full ? 'stretch' : 'flex-start',
      }]}
    >
      {icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <T v="label" style={{ color: fg, textAlign: 'center' }}>{label}</T>
    </Pressable>
  );
}

export function IconBtn({ name, label, onPress, bg = C.surface }: { name: IconName; label: string; onPress: () => void; bg?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <Icon name={name} />
    </Pressable>
  );
}

export function Card({ children, tone = 'surface', style, onPress, label }: { children: React.ReactNode; tone?: 'surface' | 'blush' | 'sky' | 'sage' | 'container' | 'primary' | 'warn'; style?: ViewStyle; onPress?: () => void; label?: string }) {
  const bg = { surface: C.surface, blush: C.blush, sky: C.sky, sage: C.sage, container: C.surfaceContainer, primary: C.primaryContainer, warn: '#FFF1D6' }[tone];
  const st: ViewStyle = { backgroundColor: bg, borderRadius: R.lg, padding: S.lg, gap: S.sm, borderWidth: tone === 'surface' ? 1 : 0, borderColor: C.outlineVariant };
  if (onPress) return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [st, style, { opacity: pressed ? 0.88 : 1 }]}>{children}</Pressable>
  );
  return <View style={[st, style]}>{children}</View>;
}

export function Tag({ label, tone = 'blush' }: { label: string; tone?: 'blush' | 'sky' | 'sage' | 'navy' | 'container' }) {
  const bg = { blush: C.blush, sky: C.sky, sage: C.sage, navy: C.navy, container: C.surfaceContainer }[tone];
  return <View style={{ alignSelf: 'flex-start', backgroundColor: bg, borderRadius: R.full, paddingHorizontal: S.md, paddingVertical: 4 }}><T v="small" style={{ color: tone === 'navy' ? '#fff' : C.navy }}>{label}</T></View>;
}

export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress?: () => void; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} accessibilityLabel={label} onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: S.lg, borderRadius: R.full, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: on ? C.navy : C.surface, borderWidth: 1, borderColor: on ? C.navy : C.outlineVariant }}>
      {icon ? <Icon name={icon} size={16} color={on ? '#fff' : C.navy} /> : null}
      <T v="labelMd" style={{ color: on ? '#fff' : C.navy }}>{label}</T>
    </Pressable>
  );
}
export const Chips = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>{children}</View>;

export function Switch({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return <RNSwitch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: C.outlineVariant, true: C.primary }} thumbColor="#fff" />;
}

export function Row({ icon, title, sub, onPress, right, tone, danger, last }: { icon?: IconName; title: string; sub?: string; onPress?: () => void; right?: React.ReactNode; tone?: string; danger?: boolean; last?: boolean }) {
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.lg, minHeight: 64, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.outlineVariant }}>
      {icon ? <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: tone ?? C.blush, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} color={danger ? C.error : C.navy} /></View> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T v="title" style={{ fontSize: 16, color: danger ? C.error : C.navy }}>{title}</T>
        {sub ? <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{sub}</T> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-right" color={C.outline} /> : null)}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed ? C.surfaceContainer : 'transparent' })}>{inner}</Pressable> : inner;
}
export const Group = ({ children }: { children: React.ReactNode }) => (
  <View style={{ backgroundColor: C.surface, borderRadius: R.lg, borderWidth: 1, borderColor: C.outlineVariant, overflow: 'hidden' }}>{children}</View>
);

export const H2 = ({ children }: { children: React.ReactNode }) => <T v="h2" accessibilityRole="header">{children}</T>;
export const Section = ({ title, children, action }: { title?: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <View style={{ gap: S.md }}>
    {title ? <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><H2>{title}</H2>{action}</View> : null}
    {children}
  </View>
);

export function Field({ label, value, onChangeText, placeholder, multiline, keyboardType, secure, hint, error, maxLength }: { label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; multiline?: boolean; keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad'; secure?: boolean; hint?: string; error?: string | null; maxLength?: number }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="labelMd">{label}</T>
      <TextInput
        accessibilityLabel={label} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={C.outline}
        multiline={multiline} keyboardType={keyboardType} secureTextEntry={secure} maxLength={maxLength} autoCapitalize="none"
        style={{ minHeight: multiline ? 110 : 52, borderRadius: R.md, borderWidth: 1, borderColor: error ? C.error : C.outlineVariant, backgroundColor: C.surface, paddingHorizontal: S.lg, paddingVertical: S.md, fontFamily: F.body, fontSize: 16, color: C.navy, textAlignVertical: multiline ? 'top' : 'center' }}
      />
      {hint && !error ? <T v="small">{hint}</T> : null}
      {error ? <T v="small" style={{ color: C.error }}>{error}</T> : null}
    </View>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }} style={{ height: 8, borderRadius: 4, backgroundColor: C.surfaceContainer, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: 8, backgroundColor: C.primary }} />
    </View>
  );
}

export function Banner({ icon = 'info-outline', text, tone = 'sky', action }: { icon?: IconName; text: string; tone?: 'sky' | 'warn' | 'sage' | 'blush'; action?: { label: string; onPress: () => void } }) {
  return (
    <Card tone={tone === 'warn' ? 'warn' : tone}>
      <View style={{ flexDirection: 'row', gap: S.md, alignItems: 'flex-start' }}>
        <Icon name={icon} size={20} />
        <T v="body" style={{ flex: 1 }}>{text}</T>
      </View>
      {action ? <Btn label={action.label} onPress={action.onPress} kind="secondary" small /> : null}
    </Card>
  );
}

export function Empty({ icon = 'inbox', title, text, action }: { icon?: IconName; title: string; text?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={{ alignItems: 'center', gap: S.md, padding: S.xl }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={28} color={C.outline} /></View>
      <T v="title" style={{ textAlign: 'center' }}>{title}</T>
      {text ? <T v="muted" style={{ textAlign: 'center' }}>{text}</T> : null}
      {action ? <Btn label={action.label} onPress={action.onPress} full={false} /> : null}
    </View>
  );
}

export function Loading() { return <View style={{ padding: S.xl, alignItems: 'center' }}><ActivityIndicator color={C.primary} /></View>; }

/* ---------- Navigation helpers ---------- */
export function useBack(fallback = '/accueil') {
  const r = useRouter();
  return useCallback(() => { if (r.canGoBack()) r.back(); else r.replace(fallback as never); }, [r, fallback]);
}
export function useGo() {
  const r = useRouter();
  return useMemo(() => ({ push: (p: string) => r.push(p as never), replace: (p: string) => r.replace(p as never), back: () => (r.canGoBack() ? r.back() : r.replace('/accueil' as never)) }), [r]);
}

/* ---------- Écran avec bandeau (pattern Stitch) ---------- */
export function Screen({ title, subtitle, tag, back = true, backTo, right, children, footer, plain, bandTone }: {
  title: string; subtitle?: string; tag?: string; back?: boolean; backTo?: string; right?: React.ReactNode; children?: React.ReactNode; footer?: React.ReactNode; plain?: boolean; bandTone?: string;
}) {
  const goBack = useBack(backTo);
  const insets = useSafeAreaInsets();
  const alert = useStore((s) => s.parcours === 'grossesse' || s.parcours === 'postpartum' || s.parcours === 'perte');
  const path = usePathname();
  const r = useRouter();
  const showHelp = alert && !path.startsWith('/alerte');
  return (
    <View style={{ flex: 1, backgroundColor: bandTone ?? C.primaryContainer }}>
      <View style={{ paddingTop: insets.top + S.sm, paddingHorizontal: S.page, paddingBottom: plain ? S.lg : S.xxl, gap: S.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          {back ? <IconBtn name="arrow-back" label="Retour" onPress={goBack} /> : <View style={{ width: 48 }} />}
          <View style={{ flexDirection: 'row', gap: S.sm, alignItems: 'center' }}>
            {tag ? <View style={{ backgroundColor: C.surface, borderRadius: R.full, paddingHorizontal: S.md, paddingVertical: 6 }}><T v="small" style={{ color: C.navy }}>{tag}</T></View> : null}
            {showHelp ? <IconBtn name="health-and-safety" label="Signes d'alerte" onPress={() => r.push('/alerte' as never)} /> : null}
            {right}
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <T v="display" accessibilityRole="header">{title}</T>
          {subtitle ? <T v="body">{subtitle}</T> : null}
        </View>
      </View>
      <View style={{ flex: 1, backgroundColor: C.bg, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, marginTop: plain ? 0 : -S.lg, overflow: 'hidden' }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={{ padding: S.page, paddingBottom: footer ? S.xl : S.xxl + S.xl, gap: S.xl }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={{ padding: S.page, paddingBottom: Math.max(insets.bottom, S.lg), gap: S.sm, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.outlineVariant }}>{footer}</View> : null}
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

/* ---------- Feuille (bottom sheet) / modale ---------- */
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children?: React.ReactNode; footer?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <RNModal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(17,24,61,0.45)', justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Fermer" style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View accessibilityViewIsModal style={{ backgroundColor: C.bg, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, maxHeight: '88%', paddingBottom: Math.max(insets.bottom, S.lg) }}>
            <View style={{ alignItems: 'center', paddingTop: S.md }}><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.outlineVariant }} /></View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: S.page, paddingTop: S.md }}>
              <T v="h2" style={{ flex: 1 }} accessibilityRole="header">{title}</T>
              <IconBtn name="close" label="Fermer" onPress={onClose} bg={C.surfaceContainer} />
            </View>
            <ScrollView contentContainerStyle={{ padding: S.page, gap: S.lg }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
            {footer ? <View style={{ paddingHorizontal: S.page, gap: S.sm }}>{footer}</View> : null}
          </View>
        </KeyboardAvoidingView>
      </View>
    </RNModal>
  );
}

export function Confirm({ open, onClose, title, text, confirmLabel, onConfirm, danger, cancelLabel = 'Annuler' }: { open: boolean; onClose: () => void; title: string; text: string; confirmLabel: string; onConfirm: () => void; danger?: boolean; cancelLabel?: string }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} footer={<>
      <Btn label={confirmLabel} kind={danger ? 'danger' : 'primary'} onPress={() => { onClose(); onConfirm(); }} />
      <Btn label={cancelLabel} kind="secondary" onPress={onClose} />
    </>}>
      <T v="bodyLg">{text}</T>
    </Sheet>
  );
}

/* ---------- Toast avec action « Annuler » ---------- */
type ToastApi = { show: (text: string, action?: { label: string; onPress: () => void }) => void };
const ToastCtx = createContext<ToastApi>({ show: () => {} });
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [t, setT] = useState<{ text: string; action?: { label: string; onPress: () => void }; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const insets = useSafeAreaInsets();
  const show = useCallback<ToastApi['show']>((text, action) => {
    clearTimeout(timer.current);
    setT({ text, action, id: Date.now() });
    timer.current = setTimeout(() => setT(null), action ? 6000 : 3200);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      {t ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: S.page, right: S.page, bottom: insets.bottom + 84 }}>
          <View accessibilityLiveRegion="polite" style={{ backgroundColor: C.navy, borderRadius: R.md, padding: S.lg, flexDirection: 'row', alignItems: 'center', gap: S.md }}>
            <T v="label" style={{ color: '#fff', flex: 1 }}>{t.text}</T>
            {t.action ? <Pressable accessibilityRole="button" onPress={() => { t.action?.onPress(); setT(null); }} style={{ paddingHorizontal: S.md, minHeight: 44, justifyContent: 'center' }}><T v="label" style={{ color: C.primaryContainer }}>{t.action.label}</T></Pressable> : null}
          </View>
        </View>
      ) : null}
    </ToastCtx.Provider>
  );
}

/* ---------- Sélecteur de date (sans dépendance) ---------- */
import { addDays, iso, monthName, parseIso, today } from '../lib/cycle';
export function DateSheet({ open, onClose, value, onPick, title = 'Choisir une date', max, min }: { open: boolean; onClose: () => void; value?: string | null; onPick: (isoDate: string) => void; title?: string; max?: string; min?: string }) {
  const base = value ? parseIso(value) : today();
  const [y, setY] = useState(base.getFullYear());
  const [m, setM] = useState(base.getMonth());
  useEffect(() => { if (open) { const b = value ? parseIso(value) : today(); setY(b.getFullYear()); setM(b.getMonth()); } }, [open, value]);
  const first = new Date(y, m, 1, 12);
  const lead = (first.getDay() + 6) % 7;
  const n = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  const step = (d: number) => { const dt = new Date(y, m + d, 1); setY(dt.getFullYear()); setM(dt.getMonth()); };
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconBtn name="chevron-left" label="Mois précédent" onPress={() => step(-1)} bg={C.surfaceContainer} />
        <T v="title" accessibilityLiveRegion="polite">{monthName(m)} {y}</T>
        <IconBtn name="chevron-right" label="Mois suivant" onPress={() => step(1)} bg={C.surfaceContainer} />
      </View>
      <View style={{ flexDirection: 'row' }}>{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <View key={i} style={{ width: `${100 / 7}%`, alignItems: 'center' }}><T v="small">{d}</T></View>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 46 }} />;
          const s = iso(new Date(y, m, d, 12));
          const off = (max && s > max) || (min && s < min);
          const sel = s === value;
          return (
            <Pressable key={i} disabled={!!off} accessibilityRole="button" accessibilityLabel={`${d} ${monthName(m)} ${y}`} accessibilityState={{ selected: sel, disabled: !!off }}
              onPress={() => { onPick(s); onClose(); }} style={{ width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? C.primary : 'transparent', opacity: off ? 0.3 : 1, borderWidth: s === iso(today()) && !sel ? 1.5 : 0, borderColor: C.navy }}>
                <T v="label" style={{ color: sel ? '#fff' : C.navy }}>{d}</T>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}
export function DateField({ label, value, onChange, max, min, hint, placeholder = 'Choisir une date' }: { label: string; value: string | null | undefined; onChange: (s: string) => void; max?: string; min?: string; hint?: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const txt = value ? `${parseIso(value).getDate()} ${monthName(parseIso(value).getMonth())} ${parseIso(value).getFullYear()}` : placeholder;
  return (
    <View style={{ gap: 6 }}>
      <T v="labelMd">{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} : ${txt}`} onPress={() => setOpen(true)} style={{ minHeight: 52, borderRadius: R.md, borderWidth: 1, borderColor: C.outlineVariant, backgroundColor: C.surface, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="bodyLg" style={{ color: value ? C.navy : C.outline }}>{txt}</T>
        <Icon name="event" color={C.outline} />
      </Pressable>
      {hint ? <T v="small">{hint}</T> : null}
      <DateSheet open={open} onClose={() => setOpen(false)} value={value} onPick={onChange} title={label} max={max} min={min} />
    </View>
  );
}
export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (s: string) => void }) {
  const [h, mi] = value.split(':').map(Number);
  const set = (hh: number, mm: number) => onChange(`${String((hh + 24) % 24).padStart(2, '0')}:${String((mm + 60) % 60).padStart(2, '0')}`);
  const Step = ({ name, f, l }: { name: IconName; f: () => void; l: string }) => <IconBtn name={name} label={l} onPress={f} bg={C.surfaceContainer} />;
  return (
    <View style={{ gap: 6 }}>
      <T v="labelMd">{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
        <Step name="remove" f={() => set(h - 1, mi)} l="Heure moins une" />
        <T v="title" style={{ minWidth: 70, textAlign: 'center' }}>{String(h).padStart(2, '0')}h{String(mi).padStart(2, '0')}</T>
        <Step name="add" f={() => set(h + 1, mi)} l="Heure plus une" />
        <View style={{ width: S.md }} />
        <Step name="expand-more" f={() => set(h, mi - 15)} l="Moins quinze minutes" />
        <Step name="expand-less" f={() => set(h, mi + 15)} l="Plus quinze minutes" />
      </View>
    </View>
  );
}
export { addDays };
