// Phantom Labs design tokens: all black (owner, 2026-12-29: "an all black app nothing crazy").
// True black, grays, and white for the one thing to press. Color is only for rank crests
// and errors, so don't add a tint to anything else.
export const colors = {
  bg: '#000000',
  surface: '#0D0D0E',
  surfaceRaised: '#1A1A1C',
  border: '#28282B',
  primary: '#FFFFFF',
  /** Words and icons on top of `primary`. */
  onPrimary: '#000000',
  primarySoft: 'rgba(255, 255, 255, 0.09)',
  accent: '#DADADD',
  text: '#FFFFFF',
  textMuted: '#A5A5AB',
  textFaint: '#7E7E85',
  danger: '#FF5C5C',
  dangerSoft: 'rgba(255, 92, 92, 0.12)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };

export const type = {
  display: { fontSize: 30, fontWeight: '700' as const, color: colors.text, letterSpacing: -0.5 },
  title: { fontSize: 20, fontWeight: '700' as const, color: colors.text, letterSpacing: -0.2 },
  heading: { fontSize: 16, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  small: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  label: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: colors.textMuted,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
};
