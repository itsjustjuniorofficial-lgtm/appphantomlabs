// Phantom Labs design tokens: all black (owner, 2026-12-29: "an all black app nothing crazy").
// True black, grays, and white for the one thing to press. Color is only for rank crests,
// the bosses and errors, so don't add a tint to anything else.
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
  success: '#FFFFFF',
  successSoft: 'rgba(255, 255, 255, 0.09)',
  danger: '#FF5C5C',
  dangerSoft: 'rgba(255, 92, 92, 0.12)',
  gold: '#FFFFFF',
  goldSoft: 'rgba(255, 255, 255, 0.09)',
  // The sections had a color each. The names stay so a screen can still say which one it is.
  gym: '#FFFFFF',
  diet: '#FFFFFF',
  looks: '#FFFFFF',
  sleep: '#FFFFFF',
  flame: '#FFFFFF',
};

/** Fills for hero cards (top-left → bottom-right): a little light on black. */
const LIFT = ['#232326', '#0D0D0E'] as const;
export const gradients = { hero: LIFT, gym: LIFT, diet: LIFT, looks: LIFT, quest: LIFT };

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
