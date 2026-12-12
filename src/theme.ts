/** Design tokens repris du projet Stitch « Design d'Application » (KIVA). */
export const C = {
  primary: '#C84C18', onPrimary: '#FFFFFF', primaryContainer: '#FADCD9',
  sky: '#D6E9FF', blush: '#FDE0DD', sage: '#D4E2D4', coral: '#F37F77',
  navy: '#11183D', bg: '#FAF6EF', surface: '#FFFFFF', surfaceContainer: '#F3ECE1',
  variant: '#4B5066', outline: '#6E7387', outlineVariant: '#E3DDD3',
  success: '#1D6B4B', warning: '#9A5B00', error: '#BA1A1A', onError: '#FFFFFF',
};
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, page: 20 };
export const R = { sm: 8, md: 16, lg: 20, xl: 28, full: 999 };
export const F = {
  display: 'NunitoSans_800ExtraBold', headline: 'NunitoSans_700Bold', title: 'NunitoSans_700Bold',
  body: 'SourceSans3_400Regular', label: 'SourceSans3_600SemiBold', bold: 'SourceSans3_700Bold',
};
export const TYPE = {
  display: { fontFamily: F.display, fontSize: 28, lineHeight: 34, color: C.navy },
  h1: { fontFamily: F.display, fontSize: 24, lineHeight: 30, color: C.navy },
  h2: { fontFamily: F.headline, fontSize: 20, lineHeight: 26, color: C.navy },
  title: { fontFamily: F.title, fontSize: 18, lineHeight: 24, color: C.navy },
  body: { fontFamily: F.body, fontSize: 15, lineHeight: 22, color: C.navy },
  bodyLg: { fontFamily: F.body, fontSize: 16, lineHeight: 24, color: C.navy },
  muted: { fontFamily: F.body, fontSize: 15, lineHeight: 22, color: C.variant },
  label: { fontFamily: F.label, fontSize: 15, lineHeight: 20, color: C.navy },
  labelMd: { fontFamily: F.label, fontSize: 14, lineHeight: 18, color: C.navy },
  small: { fontFamily: F.label, fontSize: 12, lineHeight: 16, color: C.variant },
} as const;
export type Variant = keyof typeof TYPE;
