import type { LooksProfile } from './looks';

/**
 * Color theory: which clothing colors suit you, from your undertone (warm,
 * cool or neutral) and how light or deep your coloring is. This is the
 * "seasonal" system stylists use. It's a guide, not a science: the real test
 * is a color held under your face in daylight.
 */
export type Swatch = { name: string; hex: string };
export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter' | 'Neutral';
export type ColorResult = {
  season: Season;
  title: string;
  undertone: 'warm' | 'cool' | 'neutral';
  why: string;
  best: Swatch[];
  neutrals: Swatch[];
  avoid: Swatch[];
  metal: string;
  outfits: string[];
};

const S = (name: string, hex: string): Swatch => ({ name, hex });

const PALETTES: Record<Season, Omit<ColorResult, 'undertone' | 'why'>> = {
  Spring: {
    season: 'Spring',
    title: 'Warm & bright (Spring)',
    best: [S('Coral', '#FF7F61'), S('Peach', '#FFB38A'), S('Warm turquoise', '#30C5B5'), S('Golden yellow', '#F5C242'), S('Kelly green', '#3FA34D'), S('Warm red', '#E2412E')],
    neutrals: [S('Cream', '#F3E9D2'), S('Camel', '#C19A6B'), S('Light navy', '#3B4E78'), S('Warm gray', '#9C948A')],
    avoid: [S('Black near your face', '#111111'), S('Icy pastels', '#DDE7F7'), S('Cool gray', '#8D96A3')],
    metal: 'Gold',
    outfits: ['Cream tee + light-wash jeans + tan sneakers', 'Coral or peach polo with khaki shorts', 'Light navy hoodie over a cream tee'],
  },
  Summer: {
    season: 'Summer',
    title: 'Cool & soft (Summer)',
    best: [S('Dusty blue', '#7A9CC6'), S('Lavender', '#B4A7D6'), S('Soft pink', '#E8A5B8'), S('Sea green', '#6FB7A4'), S('Raspberry', '#B03A6A'), S('Slate', '#5E6E82')],
    neutrals: [S('Soft white', '#F2F2F0'), S('Light gray', '#BFC4CA'), S('Soft navy', '#36486B'), S('Rose brown', '#8C6A6A')],
    avoid: [S('Orange', '#F28C28'), S('Mustard', '#D4A017'), S('Bright yellow', '#FFE135')],
    metal: 'Silver',
    outfits: ['Light gray hoodie + dark jeans + white sneakers', 'Dusty blue oxford shirt with navy chinos', 'Lavender or soft pink tee under a denim jacket'],
  },
  Autumn: {
    season: 'Autumn',
    title: 'Warm & deep (Autumn)',
    best: [S('Olive', '#708238'), S('Rust', '#B7410E'), S('Mustard', '#D4A017'), S('Forest green', '#2E5A3B'), S('Burnt orange', '#CC5500'), S('Teal', '#1F7A7A')],
    neutrals: [S('Chocolate brown', '#5A3A22'), S('Camel', '#C19A6B'), S('Khaki', '#B5A27A'), S('Cream', '#F3E9D2')],
    avoid: [S('Icy pastels', '#DDE7F7'), S('Neon', '#39FF14'), S('Pure black (go charcoal or brown)', '#111111')],
    metal: 'Gold or bronze',
    outfits: ['Olive overshirt + cream tee + dark jeans', 'Brown or rust hoodie with khaki cargos', 'Forest green crewneck with camel chinos'],
  },
  Winter: {
    season: 'Winter',
    title: 'Cool & high contrast (Winter)',
    best: [S('Black', '#111111'), S('Pure white', '#FFFFFF'), S('Royal blue', '#2349C5'), S('Emerald', '#0B8F5A'), S('True red', '#D0142C'), S('Burgundy', '#7A1530')],
    neutrals: [S('Charcoal', '#36393F'), S('Navy', '#1B2A4A'), S('Icy gray', '#D7DCE2'), S('Black', '#111111')],
    avoid: [S('Orange', '#F28C28'), S('Camel & beige', '#D2B48C'), S('Mustard', '#D4A017')],
    metal: 'Silver',
    outfits: ['All black with white sneakers', 'White tee + black jeans + a navy jacket', 'Burgundy or emerald hoodie with charcoal joggers'],
  },
  Neutral: {
    season: 'Neutral',
    title: 'Neutral: most colors work',
    best: [S('Navy', '#1B2A4A'), S('Teal', '#1F7A7A'), S('Burgundy', '#7A1530'), S('Olive', '#708238'), S('Denim blue', '#4A6FA5'), S('Soft white', '#F2F2F0')],
    neutrals: [S('Gray', '#8A8F98'), S('Charcoal', '#36393F'), S('Taupe', '#8B7D6B'), S('Cream', '#F3E9D2')],
    avoid: [S('Neon brights', '#39FF14'), S('Very washed-out pastels', '#EEF0F5')],
    metal: 'Gold or silver (both work)',
    outfits: ['Navy crewneck + gray chinos + white sneakers', 'Olive jacket over a white tee', 'Burgundy hoodie with dark jeans'],
  },
};

/** Null until they've answered the color questions (veins plus hair or sun). */
export function colorSeason(p: LooksProfile): ColorResult | null {
  if (!p.veins || (!p.hairColor && !p.sunReact)) return null;
  const undertone: ColorResult['undertone'] = /blue|purple/i.test(p.veins) ? 'cool' : /green|olive/i.test(p.veins) ? 'warm' : 'neutral';

  // How light or deep their overall coloring is: skin, hair and eyes.
  let depth = 0;
  if (/burns easily/i.test(p.sunReact ?? '')) depth -= 2;
  else if (/burns a little/i.test(p.sunReact ?? '')) depth -= 1;
  else if (/tans easily/i.test(p.sunReact ?? '')) depth += 1;
  else if (/deep skin/i.test(p.sunReact ?? '')) depth += 2;
  if (/black|dark brown/i.test(p.hairColor ?? '')) depth += 1;
  if (/blonde/i.test(p.hairColor ?? '')) depth -= 1;
  if (/^dark brown/i.test(p.eyeColor ?? '')) depth += 1;
  if (/blue|gray|green/i.test(p.eyeColor ?? '')) depth -= 1;
  // Dark hair on light skin is high contrast: that's Winter territory.
  const highContrast = /black|dark brown/i.test(p.hairColor ?? '') && /burns/i.test(p.sunReact ?? '');

  let season: Season;
  if (undertone === 'warm') season = depth <= -1 ? 'Spring' : 'Autumn';
  else if (undertone === 'cool') season = depth >= 1 || highContrast ? 'Winter' : 'Summer';
  else season = highContrast || depth >= 3 ? 'Winter' : depth <= -2 ? 'Summer' : 'Neutral';

  const tone = { warm: 'warm (golden) undertone', cool: 'cool (pink or blue) undertone', neutral: 'neutral undertone' }[undertone];
  const deep = depth >= 1 ? 'deeper coloring' : depth <= -1 ? 'lighter coloring' : 'medium coloring';
  const why = `Your veins point to a ${tone}, and your skin, hair and eyes give you ${deep}${highContrast ? ' with high contrast' : ''}. Colors with the same temperature and depth make your skin look clearer and brighter; the wrong ones can make you look tired or washed out.`;
  return { ...PALETTES[season], undertone, why };
}
