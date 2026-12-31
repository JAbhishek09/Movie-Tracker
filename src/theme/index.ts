export const colors = {
  background: '#0E0C12',
  card: '#1A181F',
  raised: '#221F29',
  border: '#2B2833',
  // Red belongs to the brand and small highlights. The main button is cream, so it works on top of any poster's colours.
  accent: '#E2272E',
  accentText: '#FF7276',
  accentDim: '#3A171C',
  cream: '#F7F2E8',
  ink: '#141216',
  /** Quiet buttons and chips. See-through, so they take on what is behind them. */
  fill: 'rgba(255,255,255,0.10)',
  text: '#F7F2E8',
  muted: '#BDB8C4',
  success: '#4FCB8D',
  star: '#F3BC52',
  white: '#FFFFFF',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 20, pill: 999 } as const;

export const fonts = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  /** Tall poster letters, for a few big words on a screen. */
  display: 'BigShouldersDisplay_800ExtraBold',
} as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 42, lineHeight: 44, textTransform: 'uppercase' },
  hero: { fontFamily: fonts.display, fontSize: 40, lineHeight: 43, textTransform: 'uppercase' },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
} as const;
