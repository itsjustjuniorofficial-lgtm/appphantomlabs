import type { Price } from './looks';

/**
 * Scent profiles: a cologne, body wash and lotion that go together, so you
 * smell the same from the shower to the end of the day ("layering").
 * Prices: $ under $40, $$ $40–100, $$$ over $100.
 */
export type ScentItem = { name: string; notes: string; price: Price };
export type ScentProfile = {
  id: string;
  title: string;
  vibe: string;
  when: string;
  colognes: ScentItem[];
  bodyWash: ScentItem[];
  lotion: ScentItem[];
};

export const SCENT_PROFILES: ScentProfile[] = [
  {
    id: 'vanilla',
    title: 'Vanilla & sweet',
    vibe: 'Warm, smooth and close to the skin. The “you smell good” compliment scent.',
    when: 'Evenings, dates, cooler weather. Go light in summer heat.',
    colognes: [
      { name: 'Valentino Born in Roma Uomo Intense', notes: 'Vanilla, lavender, vetiver', price: '$$$' },
      { name: 'Jean Paul Gaultier Le Male Elixir', notes: 'Vanilla, honey, tobacco, lavender', price: '$$$' },
      { name: 'Prada Luna Rossa Black', notes: 'Amber, vanilla, patchouli', price: '$$' },
    ],
    bodyWash: [{ name: 'Native Body Wash, Coconut & Vanilla', notes: 'Sweet and creamy', price: '$' }],
    lotion: [{ name: 'Bath & Body Works Warm Vanilla Sugar body cream', notes: 'Sweet vanilla; a little goes a long way', price: '$' }],
  },
  {
    id: 'bourbon',
    title: 'Bourbon & whiskey',
    vibe: 'Boozy, warm and a little spicy, like a whiskey barrel. Grown and confident.',
    when: 'Nights out and cold weather. 2 sprays is plenty: these are strong.',
    colognes: [
      { name: 'Kilian Angels’ Share', notes: 'Cognac, cinnamon, oak, vanilla', price: '$$$' },
      { name: 'Maison Margiela Replica Jazz Club', notes: 'Rum, tobacco, vanilla', price: '$$$' },
      { name: 'Lattafa Khamrah', notes: 'Boozy cinnamon, dates, vanilla (a popular budget pick)', price: '$' },
    ],
    bodyWash: [
      { name: 'Dr. Squatch Wood Barrel Bourbon soap', notes: 'Bourbon, oak, vanilla', price: '$' },
      { name: 'Bath & Body Works Men’s Bourbon body wash', notes: 'Bourbon, oak, leather', price: '$' },
    ],
    lotion: [{ name: 'Bath & Body Works Men’s Bourbon body cream', notes: 'Matches the body wash', price: '$' }],
  },
  {
    id: 'tobacco',
    title: 'Tobacco & smoky',
    vibe: 'Rich, smoky and sweet, like a fireplace. Stands out the most.',
    when: 'Fall and winter nights. Skip it for school, the gym or hot days.',
    colognes: [
      { name: 'Tom Ford Tobacco Vanille', notes: 'Tobacco leaf, vanilla, spice (the classic)', price: '$$$' },
      { name: 'Maison Margiela Replica By the Fireplace', notes: 'Smoke, chestnut, vanilla', price: '$$$' },
      { name: 'Viktor&Rolf Spicebomb Extreme', notes: 'Tobacco, vanilla, black pepper', price: '$$$' },
    ],
    bodyWash: [{ name: 'Dr. Squatch Pine Tar soap', notes: 'Smoky pine and wood', price: '$' }],
    lotion: [{ name: 'An unscented lotion (CeraVe Daily Moisturizing Lotion)', notes: 'Strong colognes shouldn’t fight a scented lotion', price: '$' }],
  },
  {
    id: 'fresh',
    title: 'Fresh & clean',
    vibe: 'Just-showered, crisp and easy. Nobody ever thinks it’s too much.',
    when: 'Every day: school, the gym, hot weather.',
    colognes: [
      { name: 'Dior Sauvage Eau de Toilette', notes: 'Bergamot, pepper, ambroxan', price: '$$$' },
      { name: 'Bleu de Chanel Eau de Toilette', notes: 'Citrus, incense, cedar', price: '$$$' },
      { name: 'Nautica Voyage', notes: 'Green apple, sea notes (cheap and well liked)', price: '$' },
      { name: 'Davidoff Cool Water', notes: 'Mint, lavender, sea notes', price: '$' },
    ],
    bodyWash: [
      { name: 'Native Body Wash, Sea Salt & Cedar', notes: 'Clean and woody', price: '$' },
      { name: 'Dove Men+Care Clean Comfort body wash', notes: 'Mild and fresh', price: '$' },
    ],
    lotion: [{ name: 'CeraVe Daily Moisturizing Lotion (unscented)', notes: 'Lets the cologne do the talking', price: '$' }],
  },
];

export const SCENT_HOW_TO = [
  'Layer it: shower with the matching body wash, put lotion on while your skin is still damp, then cologne. Scent tends to last longer on moisturized skin.',
  '2–4 sprays: neck, chest and maybe wrists. Don’t rub your wrists together. If people can smell you from across the room, it’s too much.',
  'Test before you buy: try a store tester or a small sample on your skin and smell it again after a few hours. It changes as it dries.',
  'Deodorant and a clean shirt first. Cologne on top of sweat doesn’t work.',
  'Keep bottles out of the sun and heat (not in the car) so they don’t go off.',
];

export function scentProfileFor(answer: string | undefined): ScentProfile | undefined {
  if (!answer) return undefined;
  const a = answer.toLowerCase();
  return SCENT_PROFILES.find((p) => a.includes(p.id)) ?? SCENT_PROFILES.find((p) => /whisk/.test(a) && p.id === 'bourbon') ?? SCENT_PROFILES.find((p) => /smok/.test(a) && p.id === 'tobacco') ?? SCENT_PROFILES.find((p) => /clean/.test(a) && p.id === 'fresh');
}
