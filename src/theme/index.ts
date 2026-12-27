export const colors = {
  background: '#050608',
  card: '#101216',
  raised: '#181A1F',
  border: '#2A2D33',
  accent: '#E2272E',
  // Brighter red, for small red text on dark: 4.5:1 or better.
  accentText: '#FF5A5F',
  accentDim: '#3A1114',
  text: '#F6F6F7',
  muted: '#A2A4AA',
  success: '#3FCB6B',
  star: '#EBAB3A',
  white: '#FFFFFF',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const fonts = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
} as const;

export const type = {
  hero: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36 },
  title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
} as const;
