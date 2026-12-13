// Phantom Labs design tokens: black + deep blue, minimal.
export const colors = {
  bg: '#05070D',
  surface: '#0B1120',
  surfaceRaised: '#111A2E',
  border: '#1A2440',
  primary: '#3D6BFF',
  primarySoft: 'rgba(61, 107, 255, 0.14)',
  accent: '#8FB0FF',
  text: '#E9EEF8',
  textMuted: '#8792AC',
  textFaint: '#4E5A77',
  success: '#3DDC97',
  successSoft: 'rgba(61, 220, 151, 0.12)',
  danger: '#FF5C7A',
  dangerSoft: 'rgba(255, 92, 122, 0.12)',
  gold: '#F5C451',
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
