// Phantom Labs design tokens: deep navy + electric blue, with a bright color
// for each part of the app so screens feel open and alive, not pitch black.
export const colors = {
  bg: '#0A1024',
  surface: '#131C38',
  surfaceRaised: '#1B2749',
  border: '#27365F',
  primary: '#4F7DFF',
  primarySoft: 'rgba(79, 125, 255, 0.18)',
  accent: '#8DB8FF',
  text: '#F3F6FF',
  textMuted: '#A6B2CF',
  textFaint: '#6D7A9C',
  success: '#3DDC97',
  successSoft: 'rgba(61, 220, 151, 0.15)',
  danger: '#FF6B86',
  dangerSoft: 'rgba(255, 107, 134, 0.14)',
  gold: '#FFCB57',
  goldSoft: 'rgba(255, 203, 87, 0.15)',
  // One color per section.
  gym: '#FF9548',
  diet: '#3DDC97',
  looks: '#B58CFF',
  sleep: '#43D2F5',
  flame: '#FF7A45',
};

/** Two-color fills for hero cards (top-left → bottom-right). */
export const gradients = {
  hero: ['#3E63F5', '#7B4DEB'] as const,
  gym: ['#FF8A3D', '#F5507A'] as const,
  diet: ['#1FC98A', '#1C9BD8'] as const,
  looks: ['#A66BFF', '#5B6CFF'] as const,
  quest: ['#FFB547', '#FF6F61'] as const,
};

/** A color at some opacity, e.g. soft(colors.gym, 0.15) for a tinted background. */
export function soft(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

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
