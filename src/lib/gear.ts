/**
 * Gear for your ghost. Everything is unlocked by doing things, in a fixed
 * order anyone can see: no luck, and nothing to buy. Must match gear_items in
 * the daily SQL file (the server checks what you've unlocked).
 */
export type Slot = 'hat' | 'face' | 'cape' | 'aura' | 'trail';
export type Need = 'perfect' | 'bosses' | 'crew' | 'missions';
export type GearItem = { id: string; slot: Slot; name: string; need: Need; amount: number };

/** What a ghost is wearing. */
export type Outfit = Partial<Record<Slot, string | null>>;
export type GearCounts = Record<Need, number>;

export const SLOTS: { slot: Slot; title: string }[] = [
  { slot: 'hat', title: 'Hats' },
  { slot: 'face', title: 'Face' },
  { slot: 'cape', title: 'Capes' },
  { slot: 'aura', title: 'Auras' },
  { slot: 'trail', title: 'Trails' },
];

export const GEAR: GearItem[] = [
  { id: 'beanie', slot: 'hat', name: 'Beanie', need: 'perfect', amount: 1 },
  { id: 'cap', slot: 'hat', name: 'Snapback', need: 'perfect', amount: 5 },
  { id: 'headphones', slot: 'hat', name: 'Headphones', need: 'crew', amount: 1 },
  { id: 'horns', slot: 'hat', name: 'Boss horns', need: 'bosses', amount: 3 },
  { id: 'crown', slot: 'hat', name: 'Crown', need: 'perfect', amount: 21 },
  { id: 'halo', slot: 'hat', name: 'Halo', need: 'perfect', amount: 60 },
  { id: 'shades', slot: 'face', name: 'Shades', need: 'missions', amount: 3 },
  { id: 'mask', slot: 'face', name: 'Ninja mask', need: 'bosses', amount: 1 },
  { id: 'visor', slot: 'face', name: 'Laser visor', need: 'missions', amount: 21 },
  { id: 'red_cape', slot: 'cape', name: 'Hero cape', need: 'perfect', amount: 3 },
  { id: 'night_cape', slot: 'cape', name: 'Night cape', need: 'bosses', amount: 5 },
  { id: 'gold_cape', slot: 'cape', name: 'Gold cape', need: 'perfect', amount: 30 },
  { id: 'blue_aura', slot: 'aura', name: 'Blue flame', need: 'perfect', amount: 7 },
  { id: 'fire_aura', slot: 'aura', name: 'Fire aura', need: 'perfect', amount: 14 },
  { id: 'storm_aura', slot: 'aura', name: 'Storm aura', need: 'bosses', amount: 10 },
  { id: 'spark_trail', slot: 'trail', name: 'Spark trail', need: 'missions', amount: 7 },
  { id: 'star_trail', slot: 'trail', name: 'Star trail', need: 'missions', amount: 14 },
  { id: 'comet_trail', slot: 'trail', name: 'Comet trail', need: 'crew', amount: 3 },
];

const NEEDS: Record<Need, (n: number) => string> = {
  perfect: (n) => `${n} perfect day${n === 1 ? '' : 's'}`,
  bosses: (n) => (n === 1 ? 'Beat a boss' : `Beat ${n} bosses`),
  crew: (n) => `${n} crew boss${n === 1 ? '' : 'es'}`,
  missions: (n) => `${n} missions`,
};
export const needText = (g: GearItem) => NEEDS[g.need](g.amount);
export const gearById = (id: string | null | undefined) => (id ? GEAR.find((g) => g.id === id) : undefined);
export const isUnlocked = (g: GearItem, c: GearCounts) => c[g.need] >= g.amount;
export const unlockedGear = (c: GearCounts) => GEAR.filter((g) => isUnlocked(g, c));

/** The locked item you're closest to: fewest things left to do, then the one furthest along. */
export function nextGear(c: GearCounts): (GearItem & { have: number }) | null {
  const locked = GEAR.filter((g) => !isUnlocked(g, c)).map((g) => ({ ...g, have: c[g.need] }));
  // Bosses and crew bosses take days, a perfect day or a mission takes one.
  const effort = (g: (typeof locked)[number]) => (g.amount - g.have) * (g.need === 'bosses' ? 4 : g.need === 'crew' ? 7 : 1);
  return locked.sort((a, b) => effort(a) - effort(b) || b.have / b.amount - a.have / a.amount)[0] ?? null;
}

export const wearsAnything = (o: Outfit | null | undefined) => !!o && SLOTS.some((s) => !!o[s.slot]);
