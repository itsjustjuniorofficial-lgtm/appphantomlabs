import { list, str, type Answers } from './plan/answers';

/**
 * Looks: evidence-based appearance guidance. Every tip that makes a claim
 * points at a study or a dermatology / dental body in SOURCES. Nothing here
 * pushes risky trends (see AVOID), and prescription-only or adult-only
 * treatments are marked so teens are sent to a doctor instead.
 */

// ─────────────────────────────── Your profile ───────────────────────────────

export const SKIN_TYPES = ['Oily', 'Dry', 'Combination', 'Normal', 'Sensitive'] as const;
export const SKIN_CONCERNS = ['Acne / breakouts', 'Dark marks', 'Redness', 'Dry / flaky', 'Oily shine', 'Dark circles', 'Razor bumps', 'None'];
export const HAIR_TYPES = ['Straight', 'Wavy', 'Curly', 'Coily'] as const;
export const HAIR_CONCERNS = ['Dandruff', 'Frizz / dry', 'Oily scalp', 'Thinning', 'None'];
export const FACIAL_HAIR = ['Can’t grow much yet', 'Patchy', 'Full beard', 'I keep it shaved', 'Not for me'];
export const LOOKS_EFFORT = ['Just the basics', 'Pretty serious', 'All in: full glow-up'];
export const LOOKS_WILLING = ['Daily skincare', 'Whiten my teeth', 'Get a tan', 'New haircut', 'Better clothes & colors', 'Smell good every day', 'Clean up brows & facial hair'];
export const SUN_TAN = ['Already tan', 'Pale, want a tan', 'Pale, happy with it', 'In between'];
export const SUN_REACT = ['Burns easily, barely tans', 'Burns a little, then tans', 'Tans easily, rarely burns', 'Deep skin, almost never burns'];
export const VEINS = ['Blue or purple', 'Green or olive', 'A mix / can’t tell'];
export const HAIR_COLORS = ['Black', 'Dark brown', 'Light brown', 'Blonde', 'Red / auburn'];
export const EYE_COLORS = ['Dark brown', 'Light brown / hazel', 'Green', 'Blue / gray'];
export const SCENTS = ['Vanilla & sweet', 'Bourbon & whiskey', 'Tobacco & smoky', 'Fresh & clean'];

export type SkinType = (typeof SKIN_TYPES)[number];
export type HairType = (typeof HAIR_TYPES)[number];

export type LooksProfile = {
  skinType?: SkinType;
  skinConcerns: string[];
  hairType?: HairType;
  hairConcerns: string[];
  facialHair?: string;
  /** How far they want to go, what they're up for, and the answers behind colors, tan and scent. */
  effort?: string;
  willing: string[];
  sunTan?: string;
  sunReact?: string;
  veins?: string;
  hairColor?: string;
  eyeColor?: string;
  scent?: string;
};

export function looksProfile(a: Answers | null | undefined): LooksProfile {
  if (!a) return { skinConcerns: [], hairConcerns: [], willing: [] };
  const skin = SKIN_TYPES.find((t) => t === str(a, 'skinType'));
  const hair = HAIR_TYPES.find((t) => t === str(a, 'hairType'));
  return {
    skinType: skin,
    skinConcerns: list(a, 'skinConcerns').filter((c) => c !== 'None'),
    hairType: hair,
    hairConcerns: list(a, 'hairConcerns').filter((c) => c !== 'None'),
    facialHair: str(a, 'facialHair') || undefined,
    effort: str(a, 'looksEffort') || undefined,
    willing: list(a, 'looksWilling'),
    sunTan: str(a, 'sunTan') || undefined,
    sunReact: str(a, 'sunReact') || undefined,
    veins: str(a, 'veins') || undefined,
    hairColor: str(a, 'hairColor') || undefined,
    eyeColor: str(a, 'eyeColor') || undefined,
    scent: str(a, 'scent') || undefined,
  };
}

// ─────────────────────────────── Sources ───────────────────────────────

export const SOURCES: Record<string, string> = {
  axelsson2010:
    'Axelsson J, et al. Beauty sleep: experimental study on the perceived health and attractiveness of sleep deprived people. BMJ 2010;341:c6614.',
  sundelin2013: 'Sundelin T, et al. Cues of fatigue: effects of sleep deprivation on facial appearance. Sleep 2013;36(9):1355–1360.',
  paruthi2016:
    'Paruthi S, et al. Recommended amount of sleep for pediatric populations: a consensus statement of the American Academy of Sleep Medicine. J Clin Sleep Med 2016;12(6):785–786.',
  watson2015:
    'Watson NF, et al. Recommended amount of sleep for a healthy adult: a joint consensus statement of the AASM and Sleep Research Society. Sleep 2015;38(6):843–844.',
  chang2015:
    'Chang AM, et al. Evening use of light-emitting eReaders negatively affects sleep, circadian timing, and next-morning alertness. PNAS 2015;112(4):1232–1237.',
  drake2013: 'Drake C, et al. Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed. J Clin Sleep Med 2013;9(11):1195–1200.',
  hughes2013: 'Hughes MCB, et al. Sunscreen and prevention of skin aging: a randomized trial. Ann Intern Med 2013;158(11):781–790.',
  reynolds2024: 'Reynolds RV, et al. Guidelines of care for the management of acne vulgaris. J Am Acad Dermatol 2024;90(5):1006.e1–1006.e30.',
  choi2006:
    'Choi JM, et al. A single-blinded, randomized, controlled clinical trial evaluating the effect of face washing on acne vulgaris. Pediatr Dermatol 2006;23(5):421–427.',
  draelos2006: 'Draelos ZD, et al. The effect of 2% niacinamide on facial sebum production. J Cosmet Laser Ther 2006;8(2):96–101.',
  hakozaki2002:
    'Hakozaki T, et al. The effect of niacinamide on reducing cutaneous pigmentation and suppression of melanosome transfer. Br J Dermatol 2002;147(1):20–31.',
  bissett2005: 'Bissett DL, et al. Niacinamide: a B vitamin that improves aging facial skin appearance. Dermatol Surg 2005;31(7 Pt 2):860–865.',
  mukherjee2006:
    'Mukherjee S, et al. Retinoids in the treatment of skin aging: an overview of clinical efficacy and safety. Clin Interv Aging 2006;1(4):327–348.',
  purnamawati2017:
    'Purnamawati S, et al. The role of moisturizers in addressing various kinds of dermatitis: a review. Clin Med Res 2017;15(3–4):75–87.',
  whitehead2012:
    'Whitehead RD, et al. You are what you eat: within-subject increases in fruit and vegetable consumption confer beneficial skin-color changes. PLoS One 2012;7(3):e32988.',
  stephen2011:
    'Stephen ID, Coetzee V, Perrett DI. Carotenoid and melanin pigment coloration affect perceived human health. Evol Hum Behav 2011;32(3):216–227.',
  smith2007:
    'Smith RN, et al. A low-glycemic-load diet improves symptoms in acne vulgaris patients: a randomized controlled trial. Am J Clin Nutr 2007;86(1):107–115.',
  juhl2018:
    'Juhl CR, et al. Dairy intake and acne vulgaris: a systematic review and meta-analysis of 78,529 children, adolescents, and young adults. Nutrients 2018;10(8):1049.',
  jung2014:
    'Jung JY, et al. Effect of dietary supplementation with omega-3 fatty acid and gamma-linolenic acid on acne vulgaris: a randomised, double-blind, controlled trial. Acta Derm Venereol 2014;94(5):521–525.',
  palma2015: 'Palma L, et al. Dietary water affects human skin hydration and biomechanics. Clin Cosmet Investig Dermatol 2015;8:413–421.',
  coetzee2009: 'Coetzee V, Perrett DI, Stephen ID. Facial adiposity: a cue to health? Perception 2009;38(11):1700–1711.',
  vrcek2016:
    'Vrcek I, Ozgur O, Nakra T. Infraorbital dark circles: a review of the pathogenesis, evaluation and treatment. J Cutan Aesthet Surg 2016;9(2):65–72.',
  walsh2019:
    'Walsh T, et al. Fluoride toothpastes of different concentrations for preventing dental caries. Cochrane Database Syst Rev 2019;3:CD007868.',
  worthington2019:
    'Worthington HV, et al. Home use of interdental cleaning devices, in addition to toothbrushing, for preventing and controlling periodontal diseases and dental caries. Cochrane Database Syst Rev 2019;4:CD012018.',
  yaacob2014: 'Yaacob M, et al. Powered versus manual toothbrushing for oral health. Cochrane Database Syst Rev 2014;6:CD002281.',
  outhouse2006: 'Outhouse TL, et al. Tongue scraping for treating halitosis. Cochrane Database Syst Rev 2006;2:CD005519.',
  moynihan2014:
    'Moynihan PJ, Kelly SAM. Effect on caries of restricting sugars intake: systematic review to inform WHO guidelines. J Dent Res 2014;93(1):8–18.',
  carey2014: 'Carey CM. Tooth whitening: what we now know. J Evid Based Dent Pract 2014;14 Suppl:70–76.',
  brooks2017:
    'Brooks JK, Bashirelahi N, Reynolds MA. Charcoal and charcoal-based dentifrices: a literature review. J Am Dent Assoc 2017;148(9):661–670.',
  dbo2021: 'Office for Health Improvement and Disparities (UK). Delivering better oral health: an evidence-based toolkit for prevention. 2021.',
  ogunbiyi2019: 'Ogunbiyi A. Pseudofolliculitis barbae; current treatment options. Clin Cosmet Investig Dermatol 2019;12:241–247.',
  ingprasert2016:
    'Ingprasert S, et al. Efficacy and safety of minoxidil 3% lotion for beard enhancement: a randomized, double-masked, placebo-controlled study. J Dermatol 2016;43(8):968–969.',
  olsen2002:
    'Olsen EA, et al. A randomized clinical trial of 5% topical minoxidil versus 2% topical minoxidil and placebo in the treatment of androgenetic alopecia in men. J Am Acad Dermatol 2002;47(3):377–385.',
  pierard2002:
    'Piérard-Franchimont C, et al. A multicenter randomized trial of ketoconazole 2% and zinc pyrithione 1% shampoos in severe dandruff and seborrheic dermatitis. Skin Pharmacol Appl Skin Physiol 2002;15(6):434–441.',
  draelos2010: 'Draelos ZD. Essentials of hair care often neglected: hair cleansing. Int J Trichology 2010;2(1):24–29.',
  dias2015: 'Gavazzoni Dias MF. Hair cosmetics: an overview. Int J Trichology 2015;7(1):2–15.',
  lee2011: 'Lee Y, et al. Hair shaft damage from heat and drying time of hair dryer. Ann Dermatol 2011;23(4):455–462.',
  billero2018: 'Billero V, Miteva M. Traction alopecia: the root of the problem. Clin Cosmet Investig Dermatol 2018;11:149–159.',
  boniol2012:
    'Boniol M, et al. Cutaneous melanoma attributable to sunbed use: systematic review and meta-analysis. BMJ 2012;345:e4757.',
  aad: 'American Academy of Dermatology (aad.org) patient guidance.',
  ada: 'American Dental Association (ada.org / MouthHealthy) guidance.',
  fda_sunless: 'U.S. Food and Drug Administration. Sunless tanners & bronzers (fda.gov consumer guidance).',
  fda_eyedrops: 'U.S. Food and Drug Administration. Over-the-counter eye drop labeling and safety guidance (fda.gov).',
};

// ─────────────────────────────── Tips ───────────────────────────────

export type Tip = {
  title: string;
  body: string;
  sources?: string[];
  /** Prescription, or only studied in adults: teens should ask a doctor. */
  adultsOnly?: boolean;
};

export type SectionId = 'skin' | 'tan' | 'sleep' | 'food' | 'eyes' | 'mouth' | 'teeth' | 'facialHair' | 'hair' | 'body';

export type Section = {
  id: SectionId;
  title: string;
  icon: string;
  blurb: string;
  /** Product categories to link from this section. */
  products?: string[];
};

export const SECTIONS: Section[] = [
  { id: 'skin', title: 'Skin', icon: 'sparkles-outline', blurb: 'Your morning and night routine', products: ['cleansers', 'moisturizers', 'sunscreen', 'acne'] },
  { id: 'tan', title: 'Tan', icon: 'sunny-outline', blurb: 'Get color without burning', products: ['tanning'] },
  { id: 'sleep', title: 'Sleep', icon: 'moon-outline', blurb: 'The cheapest glow-up there is' },
  { id: 'food', title: 'Food', icon: 'nutrition-outline', blurb: 'What you eat shows on your face' },
  { id: 'eyes', title: 'Eye area', icon: 'eye-outline', blurb: 'Whiter eyes, dark circles, puffiness', products: ['eyedrops'] },
  { id: 'mouth', title: 'Mouth & lips', icon: 'happy-outline', blurb: 'Pinker, smoother lips and fresh breath', products: ['lips'] },
  { id: 'teeth', title: 'Teeth', icon: 'medical-outline', blurb: 'Whiter, healthier teeth', products: ['whitening', 'teeth'] },
  { id: 'facialHair', title: 'Facial hair', icon: 'cut-outline', blurb: 'Shaving, beards, brows and razor bumps', products: ['shaving'] },
  { id: 'hair', title: 'Hair', icon: 'water-outline', blurb: 'Care for your hair type', products: ['hair'] },
  { id: 'body', title: 'Body & grooming', icon: 'body-outline', blurb: 'Smell good, clear skin everywhere', products: ['body'] },
];

/** Things people try to look better that don't work or cause harm. */
export const AVOID: Tip[] = [
  {
    title: 'Tanning beds',
    body: 'Starting sunbeds before age 35 raised melanoma risk by about 59% in a large review. A tan is skin damage. Use self-tanner if you want color.',
    sources: ['boniol2012'],
  },
  {
    title: 'Melanotan, tanning nasal sprays and tanning shots',
    body: 'Sold online as “tan without the sun”. They’re unapproved drugs: no quality control, side effects like nausea and changing moles, and doctors warn against them. Self-tanner does the job safely.',
    sources: ['fda_sunless'],
  },
  {
    title: 'Redness eye drops every day',
    body: 'Old-school whitening drops (tetrahydrozoline, like original Visine) shrink blood vessels, and when they wear off the redness can come back worse, so you need them more. Fine once in a while; not daily.',
    sources: ['fda_eyedrops'],
  },
  {
    title: 'Lemon juice, toothpaste or baking soda on your face or lips',
    body: 'Popular “hacks” that irritate and can burn skin. They don’t lighten or clear anything safely.',
    sources: ['aad'],
  },
  {
    title: '“Bone smashing” or hitting your face',
    body: 'There is no evidence it reshapes bone. It can fracture bones and damage nerves and teeth.',
  },
  {
    title: 'Steroids, SARMs, peptides and “research chemicals”',
    body: 'They can shut down your own hormone production, cause acne, hair loss and heart problems, and are illegal without a prescription. Peptides sold online for looks or muscle aren’t approved or checked, so nobody can tell you what’s in the vial.',
  },
  {
    title: 'Crash diets to get a sharper jaw',
    body: 'Lower body fat does make the face leaner, but slow and steady works. Very low calories in your teens can stunt growth and wreck energy and mood.',
    sources: ['coetzee2009'],
  },
  {
    title: 'Lemon juice, baking soda, toothpaste or charcoal on skin or teeth',
    body: 'Acids and abrasives burn skin and wear down enamel. Charcoal toothpastes have no proven whitening benefit and can be abrasive.',
    sources: ['brooks2017', 'aad'],
  },
  {
    title: 'Mewing as a jaw fix',
    body: 'No good studies show mewing changes your jaw shape. Good posture and nasal breathing are fine habits, but don’t expect bone changes.',
  },
];

function skinTypeTips(t: SkinType | undefined): Tip[] {
  switch (t) {
    case 'Oily':
      return [
        {
          title: 'Gel or foaming cleanser, twice a day',
          body: 'Wash morning and night (more often doesn’t help and can make skin produce more oil). In a 6-week trial, washing twice a day beat once a day for acne.',
          sources: ['choi2006'],
        },
        {
          title: 'Still use moisturizer, just a light gel',
          body: 'Skipping it can leave skin tight and irritated, especially once you use acne products. Look for “oil-free” and “non-comedogenic”.',
          sources: ['purnamawati2017'],
        },
        {
          title: 'Niacinamide for shine',
          body: '2% niacinamide lowered facial oil production in 4 weeks in a controlled trial. Many moisturizers already contain it.',
          sources: ['draelos2006'],
        },
      ];
    case 'Dry':
      return [
        {
          title: 'Cream cleanser, lukewarm water',
          body: 'Hot water and foaming washes strip oils. At night, a creamy cleanser; in the morning, water alone is fine.',
          sources: ['aad'],
        },
        {
          title: 'Moisturize on damp skin within 3 minutes',
          body: 'Ceramide creams repair the skin barrier and lock in water. Pat skin almost dry and apply right away.',
          sources: ['purnamawati2017', 'aad'],
        },
        { title: 'Keep showers short', body: 'Under 10 minutes, warm not hot. Use a humidifier if your room is very dry in winter.', sources: ['aad'] },
      ];
    case 'Combination':
      return [
        { title: 'Gentle gel cleanser', body: 'Cleans the oily T-zone without drying your cheeks.', sources: ['aad'] },
        {
          title: 'Light lotion all over, extra cream where dry',
          body: 'One lightweight lotion everywhere, then a little thicker cream only on dry patches.',
          sources: ['purnamawati2017'],
        },
      ];
    case 'Sensitive':
      return [
        {
          title: 'Fewer products, no fragrance',
          body: 'Every ingredient is a chance to react. Pick fragrance-free basics and add one new product at a time.',
          sources: ['aad'],
        },
        {
          title: 'Patch test first',
          body: 'Put a small amount behind your ear or on your jaw for 3–5 days before using it on your whole face.',
          sources: ['aad'],
        },
        { title: 'Mineral sunscreen', body: 'Zinc oxide and titanium dioxide are least likely to sting.', sources: ['aad'] },
      ];
    case 'Normal':
      return [
        { title: 'Keep it simple', body: 'Gentle cleanser, light moisturizer, sunscreen. That covers 90% of what skin needs.', sources: ['aad'] },
      ];
    default:
      return [];
  }
}

function concernTips(concerns: string[], adult: boolean): Tip[] {
  const tips: Tip[] = [];
  if (concerns.includes('Acne / breakouts')) {
    tips.push(
      {
        title: 'Benzoyl peroxide wash',
        body: 'A 4% benzoyl peroxide wash kills acne bacteria. Leave the lather on 1–2 minutes before rinsing. It bleaches towels and pillowcases, so use white ones.',
        sources: ['reynolds2024'],
      },
      {
        title: 'Adapalene (Differin) at night',
        body: 'A retinoid sold over the counter. Pea-sized amount on the whole face (not just spots), 3 nights a week at first, then every night. Peeling in weeks 2–4 is normal. Give it 12 weeks.',
        sources: ['reynolds2024'],
      },
      {
        title: 'Don’t pop',
        body: 'Picking pushes bacteria deeper and leaves dark marks and scars. Put a hydrocolloid patch on a spot instead.',
        sources: ['aad'],
      },
      {
        title: 'See a doctor if it’s painful or scarring',
        body: 'Deep, painful bumps or acne that leaves marks needs prescription treatment, and it works well. Earlier is better for preventing scars.',
        sources: ['reynolds2024'],
      }
    );
  }
  if (concerns.includes('Dark marks')) {
    tips.push(
      {
        title: 'Sunscreen first',
        body: 'Sun makes dark marks darker and slower to fade. Daily SPF 30+ is the most important step.',
        sources: ['aad'],
      },
      {
        title: 'Niacinamide or azelaic acid',
        body: 'Niacinamide reduced skin pigmentation in controlled studies. Azelaic acid 10% also fades marks and calms breakouts. Expect 8–12 weeks.',
        sources: ['hakozaki2002', 'reynolds2024'],
      }
    );
  }
  if (concerns.includes('Redness')) {
    tips.push({
      title: 'Calm, don’t scrub',
      body: 'Skip scrubs, toners with alcohol, and fragrance. Azelaic acid helps redness. If your cheeks flush easily and stay red, ask a doctor about rosacea.',
      sources: ['aad'],
    });
  }
  if (concerns.includes('Oily shine') && !tips.some((t) => t.title.includes('Niacinamide'))) {
    tips.push({
      title: 'Blotting papers during the day',
      body: 'Blot instead of washing again. Niacinamide at night lowers oil over a few weeks.',
      sources: ['draelos2006'],
    });
  }
  if (concerns.includes('Dry / flaky')) {
    tips.push({
      title: 'Thicker cream at night',
      body: 'Ceramide cream at night, and a thin layer of petroleum jelly on very flaky spots.',
      sources: ['purnamawati2017'],
    });
  }
  if (adult) {
    tips.push({
      title: 'Retinoids for long-term skin quality',
      body: 'Retinoids (adapalene over the counter, tretinoin by prescription) are the best-studied ingredients for texture and fine lines. Start 2–3 nights a week.',
      sources: ['mukherjee2006'],
    });
  }
  return tips;
}

export type RoutineStep = { step: string; what: string; category?: string };

/** Morning and night skin routine for your skin type and concerns. */
export function skinRoutine(p: LooksProfile): { am: RoutineStep[]; pm: RoutineStep[]; tips: Tip[] } {
  const t = p.skinType;
  const acne = p.skinConcerns.includes('Acne / breakouts');
  const marks = p.skinConcerns.includes('Dark marks') || p.skinConcerns.includes('Redness');
  const oily = t === 'Oily' || p.skinConcerns.includes('Oily shine');

  const cleanser =
    t === 'Dry' || t === 'Sensitive'
      ? 'Creamy, fragrance-free cleanser'
      : t === 'Oily' || t === 'Combination'
        ? 'Gel or foaming cleanser'
        : 'Gentle cleanser';
  const moisturizer =
    t === 'Dry' ? 'Ceramide cream' : t === 'Oily' ? 'Oil-free gel moisturizer' : t === 'Sensitive' ? 'Fragrance-free moisturizer' : 'Light lotion';

  const am: RoutineStep[] = [
    { step: 'Cleanse', what: t === 'Dry' ? 'Rinse with lukewarm water (cleanser optional)' : cleanser, category: 'cleansers' },
    { step: 'Moisturize', what: moisturizer, category: 'moisturizers' },
    { step: 'Sunscreen', what: 'SPF 30+ broad spectrum, 2 finger-lengths for face and neck', category: 'sunscreen' },
  ];
  const pm: RoutineStep[] = [
    { step: 'Cleanse', what: acne ? '4% benzoyl peroxide wash (lather sits 1–2 min)' : cleanser, category: acne ? 'acne' : 'cleansers' },
  ];
  if (acne) pm.push({ step: 'Treat', what: 'Adapalene 0.1% gel, pea-sized, whole face (start 3 nights a week)', category: 'acne' });
  else if (marks) pm.push({ step: 'Treat', what: 'Azelaic acid 10% or niacinamide serum', category: 'acne' });
  else if (oily) pm.push({ step: 'Treat', what: 'Niacinamide serum (optional)', category: 'acne' });
  pm.push({ step: 'Moisturize', what: t === 'Dry' ? 'Ceramide cream, a bit more than the morning' : moisturizer, category: 'moisturizers' });

  return { am, pm, tips: skinTypeTips(t) };
}

/** Everything else on the Skin page, after the routine. */
export function skinTips(p: LooksProfile, adult: boolean): Tip[] {
  return [
    {
      title: 'Sunscreen every single day',
      body: 'In a 4.5-year randomized trial, people who used sunscreen daily showed no detectable increase in skin aging. Reapply every 2 hours outside, and after sweating.',
      sources: ['hughes2013'],
    },
    ...concernTips(p.skinConcerns, adult),
    {
      title: 'One new product at a time',
      body: 'Wait 2 weeks before adding the next one, so if something irritates you, you know what it was. Most products need 6–12 weeks to show results.',
      sources: ['aad', 'reynolds2024'],
    },
    {
      title: 'Hands off your face',
      body: 'Wash your pillowcase weekly and clean your phone screen; resting your face on dirty hands and phones can make breakouts on that side worse.',
      sources: ['aad'],
    },
  ];
}

export function hairTips(p: LooksProfile, adult: boolean): Tip[] {
  const tips: Tip[] = [];
  switch (p.hairType) {
    case 'Straight':
      tips.push(
        {
          title: 'Wash daily or every other day',
          body: 'Straight hair shows oil fastest because it travels down the strand easily. Shampoo the scalp, not the ends.',
          sources: ['draelos2010'],
        },
        { title: 'Conditioner on the ends only', body: 'Mid-length to tips. Keeps fine hair from looking flat.', sources: ['dias2015'] }
      );
      break;
    case 'Wavy':
      tips.push(
        { title: 'Wash 2–4 times a week', body: 'Enough to stay clean without drying waves out.', sources: ['draelos2010'] },
        {
          title: 'Scrunch, don’t brush dry',
          body: 'Brushing dry wavy hair breaks up the waves into frizz. Apply a light cream or mousse to wet hair and scrunch upward.',
          sources: ['dias2015'],
        }
      );
      break;
    case 'Curly':
      tips.push(
        { title: 'Wash 1–3 times a week', body: 'Curly hair is naturally drier. Rinse with conditioner on the other days.', sources: ['draelos2010'] },
        {
          title: 'Detangle wet, with conditioner in',
          body: 'Use a wide-tooth comb or fingers, starting at the ends. Conditioner reduces friction and breakage.',
          sources: ['dias2015'],
        },
        { title: 'Leave-in conditioner + satin', body: 'A leave-in after washing, and a satin pillowcase or durag to cut frizz overnight.', sources: ['dias2015'] }
      );
      break;
    case 'Coily':
      tips.push(
        { title: 'Wash every 1–2 weeks', body: 'Coily hair is the most fragile and driest type. Deep condition every wash.', sources: ['draelos2010'] },
        {
          title: 'Seal in moisture',
          body: 'Water or leave-in first, then an oil or butter to seal it in. Sleep with a satin durag or bonnet.',
          sources: ['dias2015'],
        },
        {
          title: 'Keep braids and locs loose at the roots',
          body: 'Tight styles pulled for months can cause permanent hair loss at the hairline (traction alopecia). If it hurts or bumps form, it’s too tight.',
          sources: ['billero2018'],
        }
      );
      break;
    default:
      break;
  }
  if (p.hairConcerns.includes('Dandruff')) {
    tips.push({
      title: 'Anti-dandruff shampoo 2–3 times a week',
      body: 'Ketoconazole or zinc pyrithione shampoos both work in trials. Leave the lather on 3–5 minutes so it can act, then rinse.',
      sources: ['pierard2002'],
    });
  }
  if (p.hairConcerns.includes('Oily scalp')) {
    tips.push({ title: 'Wash more often', body: 'Daily washing is fine for an oily scalp. Use a lighter conditioner, ends only.', sources: ['draelos2010'] });
  }
  if (p.hairConcerns.includes('Frizz / dry')) {
    tips.push({
      title: 'Conditioner every wash, less heat',
      body: 'Conditioner smooths the hair surface so it reflects light and frizzes less. Use a heat protectant if you blow-dry or straighten.',
      sources: ['dias2015'],
    });
  }
  if (p.hairConcerns.includes('Thinning')) {
    tips.push(
      adult
        ? {
            title: 'Thinning: see a doctor early',
            body: '5% minoxidil grew more hair than placebo in a 48-week trial, and finasteride (prescription) also works. Both only keep working while you use them, so talk to a doctor before starting.',
            sources: ['olsen2002'],
            adultsOnly: true,
          }
        : {
            title: 'Thinning: talk to a doctor',
            body: 'Losing 50–100 hairs a day is normal. If you see a receding hairline or thin spots as a teen, a doctor can check for causes like low iron or thyroid issues. Don’t start hair-loss drugs on your own.',
            sources: ['aad'],
            adultsOnly: true,
          }
    );
  }
  tips.push(
    {
      title: 'Blow-dry on low, keep it moving',
      body: 'In a lab study, drying at about 15 cm away with constant movement caused less damage than very hot or very close drying.',
      sources: ['lee2011'],
    },
    { title: 'Cut every 4–8 weeks', body: 'Short styles every 3–4 weeks to keep the shape; longer hair every 8 weeks to clean up split ends.', sources: ['aad'] }
  );
  return tips;
}

export function facialHairTips(p: LooksProfile, adult: boolean): Tip[] {
  const tips: Tip[] = [];
  const f = p.facialHair ?? '';
  if (/grow|patchy/i.test(f)) {
    tips.push({
      title: 'Patchy is normal',
      body: 'Beard growth depends on genetics and keeps filling in through your early-to-mid 20s. Shaving does not make it grow back thicker.',
      sources: ['aad'],
    });
    if (adult) {
      tips.push({
        title: 'Minoxidil for beards (adults)',
        body: 'One 16-week trial found 3% minoxidil lotion slightly improved beard growth. It is off-label: check with a doctor first.',
        sources: ['ingprasert2016'],
        adultsOnly: true,
      });
    } else {
      tips.push({
        title: 'No minoxidil under 18',
        body: 'It hasn’t been studied for beards in teens. Keep it shaved or neatly trimmed while it fills in.',
        adultsOnly: true,
      });
    }
  }
  if (/full/i.test(f)) {
    tips.push(
      {
        title: 'Trim every 1–2 weeks',
        body: 'Neckline about 1 finger above your Adam’s apple, and keep the cheek line natural. A clean neckline makes any beard look intentional.',
      },
      {
        title: 'Wash and moisturize the skin under it',
        body: 'Flakes in your beard are usually the same as dandruff, and the same anti-dandruff shampoo works. Beard oil softens the hair and stops itching.',
        sources: ['pierard2002'],
      }
    );
  }
  tips.push(
    {
      title: 'Shave after a warm shower',
      body: 'Soft, wet hair cuts easier. Use shaving gel, shave with the grain, rinse the blade often, and don’t press hard.',
      sources: ['aad'],
    },
    {
      title: 'Razor bumps: change your tool',
      body: 'Curly hair that curls back into the skin causes razor bumps. A single-blade razor or an electric trimmer that leaves a little stubble (0.5–1 mm) prevents most of them.',
      sources: ['ogunbiyi2019'],
    },
    {
      title: 'Fresh blade every 5–7 shaves',
      body: 'Dull blades tug and irritate. Moisturize after shaving, no alcohol aftershave.',
      sources: ['aad'],
    },
    { title: 'Brows: just the strays', body: 'Tweeze stray hairs between the brows after a shower. Don’t thin the brows themselves.' }
  );
  return tips;
}

export const SLEEP_TIPS = (adult: boolean): Tip[] => [
  {
    title: 'Sleep changes how people see your face',
    body: 'After a night of short sleep, strangers rated the same people as less healthy and less attractive.',
    sources: ['axelsson2010'],
  },
  {
    title: 'What a bad night looks like',
    body: 'Sleep loss caused hanging eyelids, redder and puffier eyes, darker circles and paler skin in a controlled study.',
    sources: ['sundelin2013'],
  },
  adult
    ? { title: '7–9 hours', body: 'Adults need at least 7 hours on a regular basis.', sources: ['watson2015'] }
    : { title: '8–10 hours', body: 'Teens 13–18 need 8–10 hours. Most get far less.', sources: ['paruthi2016'] },
  {
    title: 'Screens off 1 hour before bed',
    body: 'Reading on a bright screen before bed delayed sleep and made people groggier the next morning. Night mode helps a little; putting it away helps more.',
    sources: ['chang2015'],
  },
  {
    title: 'No caffeine within 6 hours of bed',
    body: 'Caffeine taken even 6 hours before bed cut sleep by about an hour.',
    sources: ['drake2013'],
  },
  {
    title: 'Same wake-up time every day',
    body: 'Including weekends. Your body clock sets itself from when you wake up and see light.',
    sources: ['paruthi2016'],
  },
];

export const FOOD_TIPS: Tip[] = [
  {
    title: '3 more portions of fruit and veg a day',
    body: 'In 6 weeks, people who ate more fruit and veg got a warmer, healthier-looking skin tone that others noticed. Orange, red and green ones (carrots, peppers, sweet potato, spinach, tomatoes) have the most carotenoids.',
    sources: ['whitehead2012', 'stephen2011'],
  },
  {
    title: 'Cut sugary drinks and white carbs for clearer skin',
    body: 'A low-glycemic diet (fewer sugary drinks, sweets and white bread; more beans, oats, whole grains, protein) reduced acne in a 12-week randomized trial.',
    sources: ['smith2007'],
  },
  {
    title: 'Breaking out? Try less milk',
    body: 'Milk, especially skim, is linked to more acne in teens and young adults. Try cutting it for 8–12 weeks and see. Cheese and yogurt show weaker links. Get calcium from other foods.',
    sources: ['juhl2018'],
  },
  {
    title: 'Fish twice a week',
    body: 'Omega-3s reduced inflammatory acne in a small 10-week trial. Salmon, sardines or tuna count.',
    sources: ['jung2014'],
  },
  {
    title: 'Drink enough water',
    body: 'Drinking about 2 L a day improved skin hydration, mostly in people who were drinking little before. It won’t cure acne, but being dehydrated shows.',
    sources: ['palma2015'],
  },
  {
    title: 'A leaner face comes from overall body fat',
    body: 'Less facial fat is linked to looking healthier, and you can’t spot-reduce your face. Follow your diet plan and be patient; no crash diets.',
    sources: ['coetzee2009'],
  },
];

export const EYE_TIPS: Tip[] = [
  {
    title: 'Whiter eyes',
    body: 'Red eyes mostly come from short sleep, dry eyes and staring at screens. Sleep first, look away from your screen every 20 minutes, and use lubricating drops (artificial tears) when they feel dry. Low-dose brimonidine drops (Lumify) whiten for a few hours; save them for photos or big days. Eyes that are always red or hurt: see a doctor.',
    sources: ['sundelin2013', 'fda_eyedrops'],
  },
  {
    title: 'Know your dark-circle type',
    body: 'Brown circles are pigment (helped by sunscreen and niacinamide). Blue/purple are thin skin showing blood vessels (helped by sleep). Shadows are from shape (lighting, not creams).',
    sources: ['vrcek2016'],
  },
  {
    title: 'Sleep is the main fix',
    body: 'Short sleep made eyes puffier and circles darker in a controlled study.',
    sources: ['sundelin2013'],
  },
  {
    title: 'Treat allergies, stop rubbing',
    body: 'Allergies and rubbing your eyes cause dark “allergic shiners” and puffiness. An allergy pill or a doctor visit can make a visible difference.',
    sources: ['vrcek2016'],
  },
  {
    title: 'Cold to de-puff',
    body: 'A cold spoon or a cold, damp cloth for 5 minutes in the morning. Less salt at night helps with morning puffiness.',
    sources: ['vrcek2016'],
  },
  {
    title: 'Sunglasses and SPF around the eyes',
    body: 'Squinting and sun are big causes of crow’s feet. Use a mineral sunscreen if regular SPF stings your eyes.',
    sources: ['hughes2013'],
  },
];

export const MOUTH_TIPS: Tip[] = [
  {
    title: 'Pinker, smoother lips',
    body: 'Lips look pinker when they’re smooth and hydrated. 1–2 times a week, gently scrub with a sugar lip scrub (or sugar mixed with Vaseline), then seal with ointment. Balm with SPF during the day, Vaseline at night. Vaping and smoking darken lips over time.',
    sources: ['aad'],
  },
  {
    title: 'Lip balm with SPF 30',
    body: 'Lips burn too, and sun damage on the lower lip builds up over years. Reapply when you reapply sunscreen.',
    sources: ['aad'],
  },
  {
    title: 'Stop licking your lips',
    body: 'Saliva evaporates and dries them more, causing a cycle of cracking. Use a plain ointment (petroleum jelly) at night.',
    sources: ['aad'],
  },
  {
    title: 'Avoid tingly balms',
    body: 'Menthol, camphor, peppermint and fragrance can irritate dry lips and make them worse.',
    sources: ['aad'],
  },
  {
    title: 'Breathe through your nose',
    body: 'Mouth breathing dries your mouth, causes bad breath and is linked to snoring and worse sleep. If your nose is always blocked, see a doctor.',
    sources: ['ada'],
  },
  {
    title: 'Fresh breath',
    body: 'Most bad breath comes from the back of the tongue and between teeth. Brush or scrape your tongue and clean between teeth. Evidence for scraping is modest but it’s cheap and harmless.',
    sources: ['outhouse2006', 'worthington2019'],
  },
];

export const TEETH_TIPS: Tip[] = [
  {
    title: 'Brush 2 minutes, twice a day, with fluoride',
    body: 'Toothpaste with 1,350–1,500 ppm fluoride prevents more cavities than lower amounts. Check the label.',
    sources: ['walsh2019'],
  },
  {
    title: 'Spit, don’t rinse',
    body: 'Rinsing with water washes away the fluoride. Just spit out the extra foam.',
    sources: ['dbo2021'],
  },
  {
    title: 'Electric toothbrush',
    body: 'Powered (rotating) brushes removed about 21% more plaque and reduced gum inflammation more than manual brushes after 3 months.',
    sources: ['yaacob2014'],
  },
  {
    title: 'Clean between your teeth daily',
    body: 'Interdental brushes or a water flosser plus brushing reduce gum inflammation more than brushing alone. Floss if that’s what you have.',
    sources: ['worthington2019'],
  },
  {
    title: 'Fewer sugary drinks',
    body: 'Sugar is the main cause of cavities. Soda, sports drinks and energy drinks are the worst because you sip them over time. Use a straw and drink water after.',
    sources: ['moynihan2014'],
  },
  {
    title: 'Whitening the safe way',
    body: 'Peroxide whitening strips really do whiten, and sensitivity is the main side effect. Teens: ask your dentist first. Avoid charcoal and DIY acids.',
    sources: ['carey2014', 'brooks2017'],
  },
  {
    title: 'Dentist every 6 months',
    body: 'A cleaning removes stains and tartar you can’t brush off, and catches problems early.',
    sources: ['ada'],
  },
];

export const BODY_TIPS: Tip[] = [
  {
    title: 'Antiperspirant at night',
    body: 'It works better on dry skin while you sleep, and still works the next day after a shower.',
    sources: ['aad'],
  },
  {
    title: 'Shower right after training',
    body: 'Sweat sitting on skin causes body acne. Change out of sweaty clothes quickly.',
    sources: ['aad'],
  },
  {
    title: 'Back and chest acne',
    body: 'A benzoyl peroxide body wash (4–10%) left on for 2–5 minutes before rinsing. Use a white towel: it bleaches fabric.',
    sources: ['reynolds2024', 'aad'],
  },
  {
    title: 'Bumpy arms (keratosis pilaris)',
    body: 'Lotions with urea or salicylic acid smooth them out over a few weeks. Don’t scrub hard.',
    sources: ['aad'],
  },
  {
    title: 'Sunscreen on your neck, ears and arms',
    body: 'Same rules as your face when you’re outside. Sports sunscreen holds up better to sweat.',
    sources: ['hughes2013'],
  },
  {
    title: 'Nails short and clean',
    body: 'Trim straight across and file the edges. Biting them damages the nail bed and spreads germs.',
    sources: ['aad'],
  },
];

export function tanTips(p: LooksProfile): Tip[] {
  const burns = /burns easily/i.test(p.sunReact ?? '');
  const wants = /want a tan/i.test(p.sunTan ?? '') || p.willing.includes('Get a tan');
  const happyPale = /happy with it/i.test(p.sunTan ?? '');
  const tips: Tip[] = [];
  if (happyPale) {
    tips.push({
      title: 'Pale is a look',
      body: 'Clear, even skin looks better than a tan on damaged skin. Keep your sunscreen habit and pick clothes from your colors page; that does more than a tan would.',
      sources: ['hughes2013'],
    });
  }
  tips.push(
    {
      title: 'Self-tanner is the safe tan',
      body: 'Self-tanners use DHA, which reacts with the very top layer of your skin to turn it brown. No sun damage, and it fades in about a week as that layer sheds.',
      sources: ['fda_sunless'],
    },
    {
      title: wants ? 'Start with a gradual tanning lotion' : 'Want a little color? Start gradual',
      body: 'A gradual lotion (like Jergens Natural Glow) adds a shade every day or two, so mistakes are almost impossible. Once you like it, move to a foam or mousse for a deeper tan.',
      sources: ['aad'],
    },
    {
      title: 'How to apply with no streaks',
      body: 'Exfoliate the night before. Shave a few hours before, not after. Put plain lotion on elbows, knees, ankles and knuckles so they don’t go dark. Apply with a tanning mitt in thin layers, blend into your wrists and ankles, and wash your palms right after. Don’t sweat or shower for about 8 hours.',
      sources: ['aad'],
    },
    {
      title: 'Your face: drops in your moisturizer',
      body: 'Mix 2–4 tanning drops into your night moisturizer and spread it evenly, including your ears and neck. Add a drop or two to deepen it.',
      sources: ['aad'],
    },
    {
      title: 'A tan isn’t sunscreen',
      body: `Self-tan gives zero sun protection, and a sun tan only gives about SPF 3. Keep wearing SPF 30 outside.${burns ? ' Your skin burns before it tans, so skip sun tanning completely: self-tanner only.' : ''}`,
      sources: ['hughes2013', 'aad'],
    },
    {
      title: 'Spray tans: protect your eyes, nose and lips',
      body: 'DHA isn’t approved for breathing in or for eyes and lips. At a spray tan, wear the goggles and nose plugs they offer and keep your mouth closed.',
      sources: ['fda_sunless'],
    },
  );
  return tips;
}

export function tipsFor(id: SectionId, p: LooksProfile, adult: boolean): Tip[] {
  switch (id) {
    case 'tan':
      return tanTips(p);
    case 'skin':
      return skinTips(p, adult);
    case 'sleep':
      return SLEEP_TIPS(adult);
    case 'food':
      return FOOD_TIPS;
    case 'eyes':
      return EYE_TIPS;
    case 'mouth':
      return MOUTH_TIPS;
    case 'teeth':
      return TEETH_TIPS;
    case 'facialHair':
      return facialHairTips(p, adult);
    case 'hair':
      return hairTips(p, adult);
    case 'body':
      return BODY_TIPS;
  }
}

// ─────────────────────────────── Products ───────────────────────────────

export type Price = '$' | '$$' | '$$$';
export type Product = {
  name: string;
  why: string;
  /** Skin or hair types it suits best; empty = anyone. */
  for: string[];
  price: Price;
  /** Extra warning, e.g. age or prescription notes. */
  note?: string;
  /** Phantom pick: a favorite of the Phantom Labs team. */
  pick?: boolean;
};

export type ProductCategory = { id: string; title: string; icon: string; intro: string; products: Product[] };

export const PRODUCTS: ProductCategory[] = [
  {
    id: 'cleansers',
    title: 'Cleansers',
    icon: 'water-outline',
    intro: 'Wash morning and night with lukewarm water. Gentle beats harsh: you want clean, not squeaky.',
    products: [
      { name: 'Based Body Works Face Wash', why: 'Made for guys, simple to use, and a Phantom Labs team favorite.', for: [], price: '$', pick: true },
      { name: 'La Roche-Posay Effaclar Medicated Gel Cleanser', why: 'A team favorite for oily skin: 2% salicylic acid unclogs pores and blackheads.', for: ['Oily', 'Combination'], price: '$$', pick: true },
      { name: 'La Roche-Posay Toleriane Hydrating Gentle Cleanser', why: 'A team favorite for dry or sensitive skin: creamy, with ceramides, cleans without stripping.', for: ['Dry', 'Sensitive', 'Normal'], price: '$$', pick: true },
      { name: 'CeraVe Hydrating Facial Cleanser', why: 'Ceramides and hyaluronic acid; cleans without stripping.', for: ['Dry', 'Normal', 'Sensitive'], price: '$' },
      { name: 'CeraVe Foaming Facial Cleanser', why: 'Removes oil with niacinamide and ceramides so it doesn’t dry you out.', for: ['Oily', 'Combination'], price: '$' },
      { name: 'Vanicream Gentle Facial Cleanser', why: 'No fragrance, dyes or common irritants. Very low reaction risk.', for: ['Sensitive', 'Dry'], price: '$' },
      { name: 'Cetaphil Gentle Skin Cleanser', why: 'Classic gentle wash; can be used without water.', for: ['Dry', 'Sensitive', 'Normal'], price: '$' },
      { name: 'COSRX Low pH Good Morning Gel Cleanser', why: 'Light gel, gentle on the skin barrier.', for: ['Combination', 'Oily', 'Normal'], price: '$' },
      { name: 'CeraVe Acne Foaming Cream Cleanser', why: '4% benzoyl peroxide plus ceramides to limit dryness.', for: ['Oily', 'Combination'], price: '$', note: 'Bleaches towels.' },
      { name: 'PanOxyl Acne Creamy Wash 4%', why: 'Benzoyl peroxide wash dermatologists often start with.', for: ['Oily', 'Combination', 'Normal'], price: '$', note: 'Bleaches towels.' },
      { name: 'Neutrogena Oil-Free Acne Wash', why: '2% salicylic acid, cheap and easy to find.', for: ['Oily', 'Combination'], price: '$' },
    ],
  },
  {
    id: 'moisturizers',
    title: 'Moisturizers',
    icon: 'leaf-outline',
    intro: 'Every skin type needs one. Apply on slightly damp skin, morning and night.',
    products: [
      { name: 'CeraVe Daily Moisturizing Lotion', why: 'Light ceramide lotion that works for almost everyone.', for: ['Normal', 'Combination', 'Dry'], price: '$' },
      { name: 'CeraVe PM Facial Moisturizing Lotion', why: 'Niacinamide and ceramides, light enough for oily skin.', for: ['Oily', 'Combination', 'Normal'], price: '$' },
      { name: 'Neutrogena Hydro Boost Water Gel', why: 'Water-light gel with hyaluronic acid.', for: ['Oily', 'Combination'], price: '$' },
      { name: 'Vanicream Daily Facial Moisturizer', why: 'Fragrance-free, ceramides and squalane.', for: ['Sensitive', 'Normal', 'Dry'], price: '$' },
      { name: 'CeraVe Moisturizing Cream', why: 'Thick ceramide cream in a tub; great for very dry skin.', for: ['Dry', 'Sensitive'], price: '$' },
      { name: 'La Roche-Posay Toleriane Double Repair Face Moisturizer', why: 'Ceramides and niacinamide, not greasy.', for: ['Normal', 'Combination', 'Sensitive', 'Oily'], price: '$$' },
      { name: 'Cetaphil Daily Oil-Free Hydrating Lotion', why: 'Light and oil-free with hyaluronic acid.', for: ['Oily', 'Combination'], price: '$' },
      { name: 'Aveeno Calm + Restore Oat Gel Moisturizer', why: 'Oat-based gel that’s gentle on redness.', for: ['Sensitive', 'Combination'], price: '$' },
      { name: 'Clinique Dramatically Different Moisturizing Gel', why: 'Oil-free gel, a longtime classic.', for: ['Oily', 'Combination'], price: '$$' },
      { name: 'First Aid Beauty Ultra Repair Cream', why: 'Rich colloidal-oatmeal cream for dry, rough patches.', for: ['Dry', 'Sensitive'], price: '$$' },
    ],
  },
  {
    id: 'sunscreen',
    title: 'Sunscreen',
    icon: 'sunny-outline',
    intro: 'SPF 30 or higher, broad spectrum, every day. About 2 finger-lengths for face and neck. Reapply every 2 hours outside.',
    products: [
      { name: 'EltaMD UV Clear SPF 46', why: 'Zinc oxide plus niacinamide; a dermatologist favorite for acne-prone skin.', for: ['Oily', 'Combination', 'Sensitive'], price: '$$$' },
      { name: 'La Roche-Posay Anthelios Melt-in Milk SPF 60', why: 'High protection, comfortable on dry skin.', for: ['Dry', 'Normal'], price: '$$' },
      { name: 'CeraVe AM Facial Moisturizing Lotion SPF 30', why: 'Moisturizer and sunscreen in one step.', for: ['Normal', 'Dry', 'Combination'], price: '$' },
      { name: 'Neutrogena Clear Face SPF 50', why: 'Oil-free and non-comedogenic.', for: ['Oily', 'Combination'], price: '$' },
      { name: 'Beauty of Joseon Relief Sun: Rice + Probiotics SPF 50+', why: 'Light, no white cast, easy to wear daily.', for: ['Normal', 'Combination', 'Dry'], price: '$' },
      { name: 'Supergoop! Unseen Sunscreen SPF 40', why: 'Invisible gel, works under nothing or over moisturizer.', for: ['Oily', 'Normal', 'Combination'], price: '$$$' },
      { name: 'Vanicream Facial Moisturizer SPF 30', why: 'Mineral, fragrance-free, very gentle.', for: ['Sensitive', 'Dry'], price: '$' },
      { name: 'Blue Lizard Sensitive Mineral SPF 30+', why: 'Zinc and titanium only; good for face and body.', for: ['Sensitive'], price: '$' },
      { name: 'Neutrogena Ultra Sheer Dry-Touch SPF 55', why: 'Cheap, light, good for face and body outdoors.', for: ['Oily', 'Normal'], price: '$' },
      { name: 'Banana Boat Sport Ultra SPF 50', why: 'Water resistant (80 min) for sports and training outside.', for: [], price: '$' },
    ],
  },
  {
    id: 'acne',
    title: 'Acne & treatments',
    icon: 'flask-outline',
    intro: 'Active ingredients with the best evidence. Use one at a time to start, at night. Give each 8–12 weeks.',
    products: [
      { name: 'Differin Adapalene Gel 0.1%', why: 'Over-the-counter retinoid in the acne guidelines. Treats and prevents breakouts.', for: ['Oily', 'Combination', 'Normal'], price: '$$', note: 'Label: ages 12+. Peeling at first is normal.' },
      { name: 'La Roche-Posay Effaclar Duo', why: 'Benzoyl peroxide treatment you leave on, for spots or all over.', for: ['Oily', 'Combination'], price: '$$', note: 'Bleaches fabric.' },
      { name: 'Neutrogena On-the-Spot Acne Treatment', why: '2.5% benzoyl peroxide: as effective as stronger ones, less irritating.', for: ['Oily', 'Combination', 'Normal'], price: '$' },
      { name: 'Paula’s Choice Skin Perfecting 2% BHA Liquid Exfoliant', why: 'Salicylic acid that clears blackheads and clogged pores.', for: ['Oily', 'Combination'], price: '$$$' },
      { name: 'The Ordinary Niacinamide 10% + Zinc 1%', why: 'Cheap niacinamide for oil and dark marks.', for: ['Oily', 'Combination', 'Normal'], price: '$', note: 'Can sting sensitive skin; try every other night.' },
      { name: 'The Ordinary Azelaic Acid Suspension 10%', why: 'Fades dark marks and calms redness and breakouts.', for: ['Sensitive', 'Combination', 'Normal', 'Oily'], price: '$' },
      { name: 'Mighty Patch Original', why: 'Hydrocolloid patches: stop picking and flatten whiteheads overnight.', for: [], price: '$' },
    ],
  },
  {
    id: 'lips',
    title: 'Lips',
    icon: 'happy-outline',
    intro: 'SPF during the day, plain ointment at night. Skip balms that tingle.',
    products: [
      { name: 'Aquaphor Lip Protectant + Sunscreen SPF 30', why: 'Healing ointment with sun protection.', for: [], price: '$' },
      { name: 'Vaseline Original Petroleum Jelly', why: 'The simplest, most effective seal for dry lips overnight.', for: [], price: '$' },
      { name: 'CeraVe Healing Ointment', why: 'Petrolatum plus ceramides for cracked lips.', for: [], price: '$' },
      { name: 'Sara Happ The Lip Scrub', why: 'Sugar scrub that smooths flaky lips so they look pinker. 1–2× a week.', for: [], price: '$$', note: 'Gentle pressure only.' },
      { name: 'DIY scrub: sugar + a little Vaseline', why: 'Does the same as a store scrub for almost nothing. Rub gently for 30 seconds, wipe off, then ointment.', for: [], price: '$' },
      { name: 'Vaseline Lip Therapy Rosy Lips', why: 'Petroleum jelly with a subtle pink tint. Hydrates and evens out lip color.', for: [], price: '$' },
      { name: 'Laneige Lip Sleeping Mask', why: 'Thick overnight mask; nice, but plain ointment does the same job.', for: [], price: '$$', note: 'Contains fragrance.' },
    ],
  },
  {
    id: 'teeth',
    title: 'Teeth',
    icon: 'medical-outline',
    intro: 'Fluoride, a good brush and cleaning between teeth matter most. Look for the ADA Seal of Acceptance.',
    products: [
      { name: 'Any fluoride toothpaste with 1,350–1,500 ppm', why: 'Crest Cavity Protection or Colgate Cavity Protection are cheap and proven.', for: [], price: '$' },
      { name: 'Sensodyne Pronamel', why: 'Fluoride paste for sensitive teeth.', for: [], price: '$' },
      { name: 'Oral-B Pro 1000 (or any rotating electric brush)', why: 'Rotating brushes have the best plaque evidence. Built-in 2-minute timer.', for: [], price: '$$' },
      { name: 'Philips Sonicare 4100', why: 'Sonic brush with a timer and pressure sensor.', for: [], price: '$$' },
      { name: 'GUM Soft-Picks or TePe interdental brushes', why: 'Easiest way to clean between teeth daily.', for: [], price: '$' },
      { name: 'Waterpik Aquarius Water Flosser', why: 'Great if you have braces or hate flossing.', for: [], price: '$$$' },
      { name: 'Stainless steel tongue scraper', why: 'Helps fresh breath. Cheap and easy.', for: [], price: '$' },
    ],
  },
  {
    id: 'whitening',
    title: 'Teeth whitening',
    icon: 'sparkles-outline',
    intro: 'Pick one: strips whiten the most, whitening toothpaste is the gentle start. Teens: ask your dentist before strips. Whitening doesn’t change fillings or crowns.',
    products: [
      { name: 'Crest 3D Whitestrips Classic Vivid', why: 'The easy starter strips: 30 minutes a day for 10 days.', for: [], price: '$$', note: 'Teens: ask your dentist first. Stop if teeth get sensitive.' },
      { name: 'Crest 3D Whitestrips Professional Effects', why: 'Stronger strips for a bigger change over 20 days.', for: [], price: '$$', note: 'More sensitivity than the starter strips. Teens: ask your dentist first.' },
      { name: 'Colgate Optic White Pro Series toothpaste', why: '5% hydrogen peroxide paste: the strongest whitening toothpaste. Brush 2 minutes.', for: [], price: '$' },
      { name: 'Crest 3D White Brilliance toothpaste', why: 'Polishes off surface stains from coffee, soda and food. Still has fluoride.', for: [], price: '$' },
      { name: 'Sensodyne Extra Whitening', why: 'Whitening paste for sensitive teeth.', for: [], price: '$' },
      { name: 'Arm & Hammer Advance White', why: 'Baking soda paste with fluoride. Cheap stain remover.', for: [], price: '$' },
    ],
  },
  {
    id: 'tanning',
    title: 'Self-tanners',
    icon: 'sunny-outline',
    intro: 'Safe color with no sun. Start gradual, use a mitt, and remember: none of these are sunscreen.',
    products: [
      { name: 'Jergens Natural Glow Daily Moisturizer', why: 'Gradual tan in a lotion. The easiest, most forgiving start.', for: [], price: '$' },
      { name: 'Bondi Sands Self Tanning Foam', why: 'Quick-drying foam for a real tan in one go. Comes in light to dark.', for: [], price: '$' },
      { name: 'St. Tropez Self Tan Classic Bronzing Mousse', why: 'Classic mousse with a guide color so you see where it’s going.', for: [], price: '$$' },
      { name: 'Isle of Paradise Self-Tanning Drops', why: 'Mix into your moisturizer for face or body. More drops = darker.', for: [], price: '$$' },
      { name: 'Tan-Luxe The Face drops', why: 'Face drops that blend into your night moisturizer.', for: [], price: '$$' },
      { name: 'Any self-tanning mitt', why: 'Stops orange palms and streaks. Don’t skip it.', for: [], price: '$' },
    ],
  },
  {
    id: 'eyedrops',
    title: 'Eye drops',
    icon: 'eye-outline',
    intro: 'Lubricating drops are fine every day. Whitening drops are for photos and big days, not daily. Red, painful or itchy eyes that last: see a doctor.',
    products: [
      { name: 'Lumify Redness Reliever Eye Drops', why: 'Low-dose brimonidine whitens the eyes for hours, with less rebound than older drops.', for: [], price: '$$', note: 'Occasional use. Follow the label.' },
      { name: 'Systane Ultra lubricant eye drops', why: 'Artificial tears for dry, tired screen eyes. Safe to use daily.', for: [], price: '$' },
      { name: 'Refresh Tears lubricant eye drops', why: 'Another gentle daily lubricant.', for: [], price: '$' },
      { name: 'Refresh Relieva PF (preservative-free)', why: 'For sensitive eyes or using drops several times a day.', for: [], price: '$$' },
    ],
  },
  {
    id: 'shaving',
    title: 'Shaving & beard',
    icon: 'cut-outline',
    intro: 'Fewer blades and a little stubble = fewer razor bumps.',
    products: [
      { name: 'Manscaped The Plow 2.0 razor', why: 'Sharp, smooth cartridge razor with a comfortable handle. A Phantom Labs team favorite.', for: [], price: '$$', pick: true },
      { name: 'Manscaped The Lawn Mower 5.0 Ultra', why: 'Waterproof body trimmer with a guard that protects your skin. Also a team favorite.', for: [], price: '$$$', pick: true },
      { name: 'Philips Norelco OneBlade', why: 'Trims or shaves close without cutting below the skin, so fewer ingrown hairs.', for: ['Curly', 'Coily'], price: '$$' },
      { name: 'Bevel Safety Razor', why: 'Single blade made for curly, bump-prone beards.', for: ['Curly', 'Coily'], price: '$$' },
      { name: 'Gillette SkinGuard', why: 'Cartridge razor designed for sensitive, bump-prone skin.', for: [], price: '$' },
      { name: 'Cremo Shave Cream', why: 'Slick, cushiony shave with little product.', for: [], price: '$' },
      { name: 'Philips Norelco Multigroom', why: 'Beard, neckline and hair trimming in one.', for: [], price: '$$' },
      { name: 'Tweezerman Slant Tweezer', why: 'Clean up stray brow hairs between the brows and underneath. Keep the natural shape; don’t over-pluck.', for: [], price: '$' },
      { name: 'Tend Skin', why: 'Helps calm razor bumps after shaving.', for: [], price: '$$', note: 'Contains aspirin-like salicylate; skip if allergic.' },
    ],
  },
  {
    id: 'hair',
    title: 'Hair',
    icon: 'water-outline',
    intro: 'Match the product to your hair type and scalp. Your scalp needs shampoo; your ends need conditioner.',
    products: [
      { name: 'Based Body Works Shampoo & Conditioner', why: 'Clean, simple wash and conditioner for guys. A Phantom Labs team favorite.', for: [], price: '$$', pick: true },
      { name: 'Nizoral Anti-Dandruff Shampoo (ketoconazole 1%)', why: 'Antifungal shampoo with strong evidence for dandruff.', for: [], price: '$$', note: 'Leave on 3–5 min. 2× a week.' },
      { name: 'Head & Shoulders Classic Clean', why: 'Zinc pyrithione, cheap, proven for flakes.', for: ['Straight', 'Wavy'], price: '$' },
      { name: 'Vanicream Free & Clear Shampoo', why: 'For an itchy, sensitive scalp. No fragrance.', for: [], price: '$' },
      { name: 'SheaMoisture Coconut & Hibiscus Curl & Shine Shampoo', why: 'Gentle, moisturizing wash for curls.', for: ['Curly', 'Coily'], price: '$' },
      { name: 'Kinky-Curly Knot Today Leave-In', why: 'Slippery leave-in that makes detangling easy.', for: ['Curly', 'Coily'], price: '$$' },
      { name: 'Any silicone conditioner (e.g. Pantene, Garnier Fructis)', why: 'Silicones coat the hair, cut friction and frizz.', for: ['Straight', 'Wavy', 'Curly'], price: '$' },
      { name: 'CHI 44 Iron Guard Thermal Protection Spray', why: 'Heat protectant before blow-drying or straightening.', for: [], price: '$$' },
      { name: 'Satin pillowcase or durag', why: 'Less friction overnight = less frizz and breakage.', for: ['Curly', 'Coily', 'Wavy'], price: '$' },
    ],
  },
  {
    id: 'body',
    title: 'Body',
    icon: 'body-outline',
    intro: 'Clean skin, good smell, clear back.',
    products: [
      { name: 'Based Body Works Body Wash', why: 'Good everyday body wash that smells great. A Phantom Labs team favorite.', for: [], price: '$', pick: true },
      { name: 'PanOxyl Acne Foaming Wash 10%', why: 'Benzoyl peroxide for back and chest acne. Leave on 2–5 min.', for: [], price: '$', note: 'Bleaches towels and shirts.' },
      { name: 'Certain Dri Clinical Antiperspirant', why: 'Aluminum chloride for heavy sweating. Apply at night.', for: [], price: '$' },
      { name: 'Dove Men+Care Body Wash', why: 'Gentle, moisturizing everyday wash.', for: [], price: '$' },
      { name: 'CeraVe SA Smoothing Cream', why: 'Salicylic acid and urea smooth bumpy arms and rough skin.', for: [], price: '$' },
      { name: 'Vanicream Moisturizing Cream', why: 'Fragrance-free body cream for dry or eczema-prone skin.', for: [], price: '$' },
    ],
  },
];

export function productCategory(id: string): ProductCategory | undefined {
  return PRODUCTS.find((c) => c.id === id);
}

/** Products that suit you first, keeping the list's order otherwise. */
export function sortedFor(products: Product[], p: LooksProfile): { product: Product; match: string[] }[] {
  const mine = [p.skinType, p.hairType].filter(Boolean) as string[];
  const rows = products.map((product) => ({ product, match: product.for.filter((f) => mine.includes(f)) }));
  const picks = rows.filter((r) => r.product.pick);
  const rest = rows.filter((r) => !r.product.pick);
  return [...picks, ...rest.filter((r) => r.match.length), ...rest.filter((r) => !r.match.length)];
}

// ─────────────────────────────── Glow-up plan ───────────────────────────────

export type GlowStep = { title: string; why: string; href: string };

const GLOW_STEPS: Record<string, GlowStep> = {
  skin: { title: 'Lock in your skin routine', why: 'Clear skin is the biggest visible upgrade, and it’s 2 minutes morning and night.', href: '/looks/skin' },
  sleep: { title: 'Sleep 8–9 hours', why: 'In studies, people looked healthier and more attractive after a full night’s sleep.', href: '/looks/sleep' },
  colors: { title: 'Wear your colors', why: 'The right colors near your face make your skin look clearer instantly. Free if you shop smart.', href: '/looks/colors' },
  scent: { title: 'Pick your signature scent', why: 'Body wash, lotion and cologne that match. People remember how you smell.', href: '/looks/scent' },
  teeth: { title: 'Whiter teeth', why: 'Whitening toothpaste first, strips if you want more (teens: ask your dentist).', href: '/looks/teeth' },
  tan: { title: 'Get a safe tan', why: 'Self-tanner gives you color with no sun damage.', href: '/looks/tan' },
  hair: { title: 'Get a cut that fits', why: 'Bring 2–3 photos of cuts on people with your hair type. Ask your barber what suits your face.', href: '/looks/hair' },
  grooming: { title: 'Clean up brows and facial hair', why: 'Stray hairs between the brows and a clean neckline make a big difference.', href: '/looks/facialHair' },
  lips: { title: 'Smooth, pink lips', why: 'Scrub 1–2× a week, ointment at night, SPF in the day.', href: '/looks/mouth' },
  eyes: { title: 'Brighter eyes', why: 'Sleep, screen breaks and lubricating drops.', href: '/looks/eyes' },
};

const FROM_WILLING: [RegExp, string][] = [
  [/skincare/i, 'skin'],
  [/teeth/i, 'teeth'],
  [/tan/i, 'tan'],
  [/haircut/i, 'hair'],
  [/clothes|colors/i, 'colors'],
  [/smell/i, 'scent'],
  [/brows|facial hair/i, 'grooming'],
];

/**
 * What to work on first, from what they said they're up for and how far
 * they want to go. Skin and sleep always come first: they do the most.
 */
export function glowUpPlan(p: LooksProfile): GlowStep[] {
  const keys = ['skin'];
  for (const w of p.willing) {
    const k = FROM_WILLING.find(([re]) => re.test(w))?.[1];
    if (k && !keys.includes(k)) keys.push(k);
  }
  for (const k of ['sleep', 'colors', 'scent', 'teeth', 'lips', 'eyes', 'grooming', 'hair']) if (!keys.includes(k)) keys.push(k);
  const n = /all in/i.test(p.effort ?? '') ? 8 : /serious/i.test(p.effort ?? '') ? 5 : 3;
  return keys.slice(0, Math.max(n, Math.min(keys.length, p.willing.length + 1))).slice(0, 8).map((k) => GLOW_STEPS[k]);
}
