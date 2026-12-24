import type { WorkoutDay } from '../types';
import { firstNumber, fitnessGoalOf, list, mentions, str, type Answers, type FitnessGoal } from './answers';

type Equip = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'pullup' | 'bench' | 'band' | 'kettlebell';
type Injury = 'knees' | 'back' | 'shoulders' | 'wrists';
type Pattern =
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'hPush'
  | 'incline'
  | 'vPush'
  | 'hPull'
  | 'vPull'
  | 'rear'
  | 'delts'
  | 'biceps'
  | 'triceps'
  | 'calves'
  | 'core'
  | 'power';

/** name, equipment it needs (all of), injuries it's not good for. Ordered best-first. */
type Ex = [name: string, needs: Equip[], avoid: Injury[]];

const LIBRARY: Record<Pattern, Ex[]> = {
  squat: [
    ['Barbell back squat', ['barbell'], ['knees', 'back']],
    ['Goblet squat', ['dumbbell'], ['knees']],
    ['Kettlebell goblet squat', ['kettlebell'], ['knees']],
    ['Leg press (pain-free depth)', ['machine'], []],
    ['Bodyweight squat', [], ['knees']],
    ['Box squat to a chair (pain-free depth)', [], []],
  ],
  hinge: [
    ['Romanian deadlift', ['barbell'], ['back']],
    ['Dumbbell Romanian deadlift', ['dumbbell'], ['back']],
    ['Hip thrust', ['barbell', 'bench'], []],
    ['Dumbbell hip thrust', ['dumbbell', 'bench'], []],
    ['Kettlebell swing', ['kettlebell'], ['back']],
    ['Bodyweight good mornings (slow)', [], ['back']],
    ['Single-leg glute bridge', [], []],
    ['Hamstring walkouts from a bridge', [], []],
  ],
  lunge: [
    ['Bulgarian split squat (dumbbells)', ['dumbbell', 'bench'], ['knees']],
    ['Dumbbell walking lunge', ['dumbbell'], ['knees']],
    ['Lying hamstring curl', ['machine'], []],
    ['Reverse lunge', [], ['knees']],
    ['Step-ups onto a sturdy chair', [], ['knees']],
    ['Side-lying leg raises', [], []],
    ['Glute bridge march', [], []],
  ],
  hPush: [
    ['Barbell bench press', ['barbell', 'bench'], ['shoulders']],
    ['Dumbbell bench press', ['dumbbell', 'bench'], []],
    ['Dumbbell floor press', ['dumbbell'], []],
    ['Push-ups', [], ['wrists']],
    ['Band chest press', ['band'], []],
    ['Push-ups on your fists (wrist-friendly)', [], []],
  ],
  incline: [
    ['Incline dumbbell press', ['dumbbell', 'bench'], ['shoulders']],
    ['Cable fly', ['cable'], ['shoulders']],
    ['Feet-elevated push-ups', [], ['wrists', 'shoulders']],
    ['Incline push-ups (hands on a bench or counter)', [], ['wrists']],
    ['Band chest fly', ['band'], []],
    ['Push-up plus (scap push-ups)', [], []],
  ],
  vPush: [
    ['Standing overhead press', ['barbell'], ['shoulders', 'back']],
    ['Seated dumbbell shoulder press', ['dumbbell'], ['shoulders']],
    ['Band overhead press', ['band'], ['shoulders']],
    ['Pike push-ups', [], ['shoulders', 'wrists']],
    ['Landmine-style press (one arm, light)', ['barbell'], []],
    ['Incline push-ups (hands on a bench or counter)', [], ['wrists']],
    ['Push-up plus (scap push-ups)', [], []],
  ],
  hPull: [
    ['Barbell row', ['barbell'], ['back']],
    ['Chest-supported dumbbell row', ['dumbbell', 'bench'], []],
    ['Seated cable row', ['cable'], []],
    ['One-arm dumbbell row', ['dumbbell'], []],
    ['Band row', ['band'], []],
    ['Inverted row under a sturdy table', [], []],
  ],
  vPull: [
    ['Pull-ups (or assisted pull-ups)', ['pullup'], ['shoulders']],
    ['Lat pulldown', ['machine'], []],
    ['Band lat pulldown', ['band'], []],
    ['Chin-up negatives (5 sec down)', ['pullup'], ['shoulders']],
    ['Superman pulls (lying on your stomach)', [], []],
  ],
  rear: [
    ['Face pulls', ['cable'], []],
    ['Band face pulls', ['band'], []],
    ['Rear-delt dumbbell fly', ['dumbbell'], []],
    ['Prone Y-raises (lying on your stomach)', [], []],
  ],
  delts: [
    ['Dumbbell lateral raise', ['dumbbell'], []],
    ['Cable lateral raise', ['cable'], []],
    ['Band lateral raise', ['band'], []],
    ['Prone Y-raises (lying on your stomach)', [], []],
  ],
  biceps: [
    ['Dumbbell curl', ['dumbbell'], []],
    ['Cable curl', ['cable'], []],
    ['Band curl', ['band'], []],
    ['Chin-up hold (top position)', ['pullup'], []],
    ['Towel curls (pull hard against your foot)', [], []],
  ],
  triceps: [
    ['Cable triceps pushdown', ['cable'], []],
    ['Overhead dumbbell extension', ['dumbbell'], ['shoulders']],
    ['Band triceps pushdown', ['band'], []],
    ['Close-grip push-ups', [], ['wrists']],
    ['Bench dips', ['bench'], ['shoulders', 'wrists']],
    ['Diamond push-ups on knees', [], ['wrists']],
    ['Triceps kickbacks with a backpack', [], []],
  ],
  calves: [
    ['Standing calf raises (pause at the top)', [], []],
  ],
  core: [
    ['Hanging knee raises', ['pullup'], ['shoulders']],
    ['Cable crunch', ['cable'], ['back']],
    ['Dead bugs', [], []],
    ['Plank', [], ['wrists']],
    ['Side plank', [], []],
  ],
  power: [
    ['Box jumps (step down)', [], ['knees']],
    ['Kettlebell swing', ['kettlebell'], ['back']],
    ['Broad jumps', [], ['knees']],
    ['Explosive push-ups', [], ['wrists', 'shoulders']],
    ['Med-ball or backpack chest throws (fast)', [], []],
  ],
};

type DayTemplate = { focus: string; patterns: Pattern[]; lower?: boolean };

const T: Record<string, DayTemplate> = {
  fullA: { focus: 'Full body A', patterns: ['squat', 'hPush', 'hPull', 'hinge', 'core', 'delts', 'biceps'] },
  fullB: { focus: 'Full body B', patterns: ['hinge', 'vPush', 'vPull', 'lunge', 'core', 'triceps', 'calves'], lower: true },
  fullC: { focus: 'Full body C', patterns: ['lunge', 'incline', 'hPull', 'squat', 'rear', 'core', 'biceps'] },
  push: { focus: 'Push: chest, shoulders, triceps', patterns: ['hPush', 'vPush', 'incline', 'delts', 'triceps', 'core'] },
  pull: { focus: 'Pull: back & biceps', patterns: ['vPull', 'hPull', 'rear', 'biceps', 'core', 'calves'] },
  legs: { focus: 'Legs & core', patterns: ['squat', 'hinge', 'lunge', 'calves', 'core'], lower: true },
  upper: { focus: 'Upper body', patterns: ['hPush', 'hPull', 'vPush', 'vPull', 'biceps', 'triceps'] },
  lowerA: { focus: 'Lower body (squat focus)', patterns: ['squat', 'hinge', 'lunge', 'calves', 'core'], lower: true },
  lowerB: { focus: 'Lower body (hinge focus)', patterns: ['hinge', 'lunge', 'squat', 'core', 'calves'], lower: true },
};

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Which weekdays (index into WEEK) are training days, by number of days. */
const SCHEDULE: Record<number, number[]> = {
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
};

function equipmentFor(a: Answers): Set<Equip> {
  const spot = str(a, 'trainingSpot');
  if (/gym|both/i.test(spot)) return new Set<Equip>(['barbell', 'dumbbell', 'machine', 'cable', 'pullup', 'bench', 'band', 'kettlebell']);
  const have = list(a, 'equipment').join(' ').toLowerCase();
  const eq = new Set<Equip>();
  if (/dumbbell/.test(have)) eq.add('dumbbell');
  if (/pull-?up|bar\b/.test(have)) eq.add('pullup');
  if (/band/.test(have)) eq.add('band');
  if (/bench/.test(have)) eq.add('bench');
  if (/kettle/.test(have)) eq.add('kettlebell');
  if (/barbell|rack/.test(have)) eq.add('barbell');
  return eq;
}

function injuriesFor(a: Answers): { set: Set<Injury>; other: string } {
  const text = list(a, 'injuries').join(', ');
  const set = new Set<Injury>();
  if (mentions(text, ['knee'])) set.add('knees');
  if (mentions(text, ['back', 'spine', 'disc'])) set.add('back');
  if (mentions(text, ['shoulder', 'rotator'])) set.add('shoulders');
  if (mentions(text, ['wrist', 'hand'])) set.add('wrists');
  const known = /^(none|no|nope|knees|lower back|shoulders|wrists)$/i;
  const other = list(a, 'injuries')
    .filter((t) => !known.test(t.trim()))
    .join(', ');
  return { set, other };
}

/** Injuries they told the check-in about, e.g. ["knees", "back"] (anything else as typed). */
export function injuriesIn(a: Answers): string[] {
  const { set, other } = injuriesFor(a);
  return [...set, ...(other ? [other] : [])];
}

/**
 * Best exercise for a movement that fits the equipment and injuries. Avoids
 * repeating one within a day, and prefers the least-used one across the week
 * so a second upper or leg day gets some variety.
 */
function pick(pattern: Pattern, eq: Set<Equip>, injuries: Set<Injury>, usedToday: Set<string>, week: Map<string, number>): string {
  const ok = LIBRARY[pattern].filter(([, needs, avoid]) => needs.every((n) => eq.has(n)) && !avoid.some((i) => injuries.has(i)));
  const fresh = ok.filter(([name]) => !usedToday.has(name));
  const pool = fresh.length ? fresh : ok.length ? ok : [LIBRARY[pattern][LIBRARY[pattern].length - 1]];
  const least = Math.min(...pool.map(([name]) => week.get(name) ?? 0));
  const [name] = pool.find(([n]) => (week.get(n) ?? 0) === least)!;
  usedToday.add(name);
  week.set(name, (week.get(name) ?? 0) + 1);
  return name;
}

type Goal = 'muscle' | 'fat' | 'strength' | 'athletic' | 'health';

/** Leaner goals still lift like muscle-building: heavy work is what keeps muscle while fat comes off. */
function goalOf(a: Answers): Goal {
  const g = fitnessGoalOf(a);
  return g === 'leanMuscle' || g === 'shred' ? 'muscle' : g;
}

type Cardio = 'stairs' | 'run' | 'swim' | 'walk' | 'bike' | 'rope' | 'sports';

/** Cardio they said they like, in their order, plus what their gym has. */
function cardioFor(a: Answers): { likes: Cardio[]; hates: boolean; pool: boolean; sauna: boolean } {
  const picks = list(a, 'cardio');
  const text = picks.join(', ').toLowerCase();
  const extras = list(a, 'gymExtras').join(', ').toLowerCase();
  const likes: Cardio[] = [];
  const add = (c: Cardio, re: RegExp) => re.test(text) && !likes.includes(c) && likes.push(c);
  for (const p of picks) {
    const t = p.toLowerCase();
    if (/stair|step/.test(t)) add('stairs', /stair|step/);
    else if (/swim|pool|laps/.test(t)) add('swim', /swim|pool|laps/);
    else if (/run|jog|sprint|track/.test(t)) add('run', /run|jog|sprint|track/);
    else if (/walk|hike|incline/.test(t)) add('walk', /walk|hike|incline/);
    else if (/bik|cycl|spin|row/.test(t)) add('bike', /bik|cycl|spin|row/);
    else if (/rope/.test(t)) add('rope', /rope/);
    else if (/sport|ball|soccer|tennis|box/.test(t)) add('sports', /sport|ball|soccer|tennis|box/);
  }
  return {
    likes,
    hates: /don.?t like|hate|no cardio/.test(text),
    pool: /pool/.test(extras) || likes.includes('swim'),
    sauna: /sauna/.test(extras),
  };
}

/** One cardio session, easy (zone 2) or as intervals. */
function cardioLine(c: Cardio, kind: 'after' | 'own' | 'intervals', knees: boolean): string {
  const m = kind === 'after' ? '15–20 min' : '25–40 min';
  if (kind === 'intervals') {
    const what = { stairs: 'StairMaster', run: knees ? 'bike' : 'track or treadmill', swim: 'pool', walk: 'treadmill (steep incline)', bike: 'bike', rope: 'jump rope', sports: 'bike' }[c];
    return `Cardio: ${what} intervals, 10 rounds of 30 sec hard / 60 sec easy`;
  }
  switch (c) {
    case 'stairs':
      return `Cardio: StairMaster ${m}, steady pace you could still talk at`;
    case 'run':
      return knees ? `Cardio: bike ${m} at an easy pace (easier on your knees than running)` : `Cardio: easy run ${m}, at a pace you could still talk at`;
    case 'swim':
      return `Cardio: swim ${kind === 'after' ? '15–20 min' : '20–30 min'} of easy laps (any stroke, rest when you need to)`;
    case 'walk':
      return `Cardio: incline walk ${m} (treadmill at 8–12% incline, or hills)`;
    case 'bike':
      return `Cardio: bike or rower ${m}, steady pace`;
    case 'rope':
      return 'Cardio: jump rope, 10 rounds of 1 min on / 30 sec off';
    default:
      return 'Cardio: play your sport, or 30 min of pickup games. That counts';
  }
}

/** Sets × reps and rest for the n-th exercise of a day. */
function dose(goal: Goal, index: number, beginner: boolean, name: string): string {
  const hold = /plank|hold|dead bug|superman|y-raise/i.test(name);
  const max = /^(pull-ups|push-ups|inverted|close-grip|diamond|feet-elevated|incline push|push-ups on)/i.test(name);
  const power = /jump|throw|explosive|swing/i.test(name);
  const cap = (s: number) => (beginner ? Math.min(s, 3) : s);

  if (hold) return `${cap(3)} × 30–45 sec · rest 45 sec`;
  if (power) return `${cap(4)} × 5 (fast, full reset each rep) · rest 90 sec`;
  if (/calf/i.test(name)) return `${cap(4)} × 12–15 · rest 45 sec`;
  if (max) return `${cap(3)} × as many as you can, stopping 1–2 reps short of failure · rest 90 sec`;

  const main = index === 0;
  const second = index === 1;
  switch (goal) {
    case 'strength':
      if (main) return beginner ? '3 × 5 · rest 2–3 min' : '5 × 3–5 · rest 3 min';
      if (second) return `${cap(4)} × 5–8 · rest 2 min`;
      return '3 × 8–12 · rest 90 sec';
    case 'muscle':
      if (main || second) return `${cap(4)} × 6–10 · rest 2 min`;
      return '3 × 10–15 · rest 60–90 sec';
    case 'fat':
      if (main || second) return '3 × 8–12 · rest 90 sec';
      return '3 × 12–15 · rest 45–60 sec';
    case 'athletic':
      if (main || second) return `${cap(4)} × 5–8 · rest 2 min`;
      return '3 × 8–12 · rest 60–90 sec';
    default:
      if (main || second) return '3 × 8–12 · rest 90 sec';
      return '2–3 × 12–15 · rest 60 sec';
  }
}

function minutesFor(a: Answers): number {
  const text = str(a, 'sessionTime');
  const nums = text.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  if (!nums.length) return 45;
  const n = nums.length >= 2 ? Math.round((nums[0] + nums[1]) / 2 / 5) * 5 : nums[0];
  return /h(ou)?r/i.test(text) && n < 5 ? Math.round(n * 60) : n;
}

function exerciseCount(minutes: number): number {
  if (minutes <= 25) return 3;
  if (minutes <= 35) return 4;
  if (minutes <= 50) return 5;
  if (minutes <= 75) return 6;
  return 7;
}

/** Brand new to working out ("Never" is from the older check-in). */
function neverTrained(a: Answers): boolean {
  return str(a, 'workouts') === 'Never' || /just starting|never/i.test(str(a, 'experience'));
}

function trainingDays(a: Answers): number {
  const n = firstNumber(str(a, 'trainingDays')) ?? 3;
  let days = Math.max(2, Math.min(6, Math.round(n)));
  if (neverTrained(a)) days = Math.min(days, 3);
  return days;
}

function templatesFor(days: number, goal: Goal, beginner: boolean): DayTemplate[] {
  switch (days) {
    case 2:
      return [T.fullA, T.fullB];
    case 3:
      return beginner || goal === 'fat' || goal === 'health' ? [T.fullA, T.fullB, T.fullC] : [T.push, T.pull, T.legs];
    case 4:
      return [T.upper, T.lowerA, { ...T.upper, focus: 'Upper body (pull focus)', patterns: ['vPull', 'hPush', 'hPull', 'vPush', 'rear', 'biceps'] }, T.lowerB];
    case 5:
      return [T.push, T.pull, T.legs, T.upper, T.lowerB];
    default:
      return [T.push, T.pull, T.legs, T.push, T.pull, T.legs];
  }
}

export function sportMentioned(a: Answers): boolean {
  return mentions(str(a, 'currentRoutine') + ' ' + str(a, 'goalWhy'), [
    'sport',
    'practice',
    'basketball',
    'soccer',
    'football',
    'baseball',
    'track',
    'wrestl',
    'volleyball',
    'tennis',
    'hockey',
    'boxing',
    'mma',
    'swim',
    'lacrosse',
    'team',
  ]);
}

export function buildWorkout(a: Answers): { days: WorkoutDay[]; notes: string[]; basedOn: string[] } {
  const goal = goalOf(a);
  const experience = str(a, 'experience');
  const beginner = neverTrained(a) || /under 6|new|beginner/i.test(experience);
  const eq = equipmentFor(a);
  const { set: injuries, other: otherInjury } = injuriesFor(a);
  const minutes = minutesFor(a);
  const count = exerciseCount(minutes);
  const days = trainingDays(a);
  const templates = templatesFor(days, goal, beginner);
  const sport = sportMentioned(a);
  const detailed = fitnessGoalOf(a);
  const cardio = cardioFor(a);

  const plan: WorkoutDay[] = WEEK.map((day) => ({ day, focus: '', exercises: [] }));
  const week = new Map<string, number>();
  SCHEDULE[days].forEach((weekday, i) => {
    const t = templates[i];
    const used = new Set<string>();
    let patterns = t.patterns;
    if (goal === 'athletic' && t.lower) patterns = ['power', ...patterns];
    const exercises = patterns.slice(0, count).map((p, n) => {
      const name = pick(p, eq, injuries, used, week);
      return `${name} · ${dose(goal, n, beginner, name)}`;
    });
    if (goal === 'fat' && minutes >= 30) {
      const fav = cardio.likes.find((c) => c !== 'sports' && c !== 'swim');
      exercises.push(`Finisher: 8–10 min intervals, 30 sec hard / 60 sec easy (${fav ? cardioLine(fav, 'intervals', injuries.has('knees')).replace(/^Cardio: | intervals.*$/g, '') : 'bike, rower, stairs or sprints'})`);
    }
    if (goal === 'athletic' && t.lower && !injuries.has('knees')) exercises.push('Sprints: 6 × 40 yards, walk back to recover');
    if (minutes >= 80) exercises.push('Cooldown: 15 min incline walk or easy bike');
    plan[weekday] = {
      day: WEEK[weekday],
      focus: t.focus,
      exercises,
      minutes,
      warmup: t.lower
        ? '5 min easy cardio, 10 leg swings each side, 10 bodyweight squats, then 2 light sets of the first exercise'
        : '5 min easy cardio, 10 arm circles each way, 10 band pull-aparts or scap push-ups, then 2 light sets of the first exercise',
    };
  });

  // Days off: walk and stretch, with Sunday as full rest.
  plan.forEach((d, i) => {
    if (d.exercises.length) return;
    if (i === 6) {
      d.focus = 'Rest';
      d.exercises = ['Full rest. Sleep in, eat well, and look over next week’s plan'];
    } else {
      d.focus = 'Active recovery';
      d.exercises = [
        goal === 'fat' ? 'Walk 30–45 min (aim for 8,000–10,000 steps today)' : 'Walk 20–30 min or an easy bike ride',
        'Stretch 10 min: hips, hamstrings, chest and upper back (hold each 30 sec)',
      ];
      if (sport) d.exercises.unshift('Practice or game day? That counts as your workout');
    }
  });

  placeCardio(plan, detailed, cardio, injuries.has('knees'));

  const notes: string[] = [];
  const routine = str(a, 'currentRoutine').trim();
  if (routine && !/^(nothing|none|no)/i.test(routine)) {
    notes.push(`You told me you currently do: “${routine}”. This plan keeps that going but gives every session a clear structure.`);
  }
  if (beginner) {
    notes.push(
      'New to this? Pick a weight you could lift 2–3 more times than the plan says. Learn the movement first; the weight comes later. Look up a 1-minute form video before each new exercise.'
    );
  }
  notes.push(
    eq.size === 0
      ? 'Progress: when every set hits the top of the range, add 2 reps next time, or slow the lowering to 3 seconds.'
      : 'Progress: when you hit the top of the rep range on every set, add a little weight next time (2.5–5 lb on dumbbells, 5–10 lb on a barbell).'
  );
  notes.push('Write down what you lift each session (notes app is fine). Beating last week’s numbers is the whole game.');
  if (neverTrained(a) && (firstNumber(str(a, 'trainingDays')) ?? 0) > 3) {
    notes.push('You said you could do more days. Start with 3 for the first month so it sticks, then redo your check-in to add more.');
  }
  if (injuries.size) {
    notes.push(
      `Built around your ${[...injuries].join(' and ')}: exercises that usually aggravate ${injuries.size > 1 ? 'them' : 'it'} are swapped out. Sharp pain means stop. Get it checked by a doctor or physio if it keeps hurting.`
    );
  }
  if (otherInjury) notes.push(`You mentioned: “${otherInjury}”. Go light on anything that hurts and ask a doctor or physio before pushing it.`);
  if (sport) notes.push('Playing a sport: keep the hardest leg day at least 2 days before a game, and count practices as cardio.');
  notes.push(...whyNotes(goal, detailed, cardio));
  if (/^(at home|outside)/i.test(str(a, 'trainingSpot')) && eq.size === 0) {
    notes.push('No equipment needed for any of this. A backpack filled with books makes a great weight when bodyweight gets easy.');
  }

  const goalLabel = {
    muscle: 'Build muscle',
    leanMuscle: 'Build muscle & stay lean',
    shred: 'Lean & vascular',
    fat: 'Lose fat',
    strength: 'Get stronger',
    athletic: 'Athletic',
    health: 'Get healthier',
  }[detailed];
  const basedOn = [goalLabel, `${days} days a week`, str(a, 'trainingSpot') || 'Gym', `${minutes} min sessions`];
  if (injuries.size) basedOn.push(`Safe for ${[...injuries].join(' & ')}`);
  if (cardio.likes.length) basedOn.push(cardio.likes.length > 2 ? 'Your cardio' : `Cardio: ${cardio.likes.map((c) => CARDIO_NAME[c]).join(' & ')}`);
  return { days: plan, notes, basedOn };
}

const CARDIO_NAME: Record<Cardio, string> = { stairs: 'StairMaster', run: 'running', swim: 'swimming', walk: 'incline walks', bike: 'biking', rope: 'jump rope', sports: 'sports' };

/** Cardio sessions a week, by goal. Leaner goals get more. */
const CARDIO_PER_WEEK: Record<FitnessGoal, number> = { shred: 4, leanMuscle: 3, fat: 3, health: 3, muscle: 2, strength: 2, athletic: 2 };

/**
 * Adds the cardio they like to the week: long easy sessions on days off
 * first, then short ones after upper-body lifting. Plus the sauna after
 * training if their gym has one.
 */
function placeCardio(plan: WorkoutDay[], goal: FitnessGoal, c: ReturnType<typeof cardioFor>, knees: boolean) {
  let likes: Cardio[] = c.likes.length ? c.likes : c.hates ? [] : ['walk'];
  if (c.pool && !likes.includes('swim') && likes.length) likes = [...likes, 'swim'];
  let sessions = likes.length ? CARDIO_PER_WEEK[goal] : 0;
  let k = 0;
  const next = () => likes[k++ % likes.length];
  const isTraining = (d: WorkoutDay) => !!d.warmup;
  const off = plan.filter((d, i) => !isTraining(d) && i !== 6);
  for (const d of off) {
    if (!sessions) break;
    const kind = next();
    // A day off already has a walk; swap it for the cardio they like.
    d.exercises = [cardioLine(kind, 'own', knees), ...d.exercises.filter((l) => !/^Walk /.test(l))];
    sessions--;
  }
  // Upper-body days first, so legs get a break from stairs and running.
  const training = plan.filter(isTraining).sort((x, y) => Number(/leg|lower/i.test(x.focus)) - Number(/leg|lower/i.test(y.focus)));
  const intervalsOk = goal === 'shred' || goal === 'fat';
  for (const d of training) {
    if (!sessions) break;
    if (d.exercises.some((l) => /^finisher:/i.test(l))) continue;
    let kind = next();
    if (kind === 'sports') kind = likes.find((x) => x !== 'sports') ?? 'walk';
    const hard = intervalsOk && sessions % 2 === 0 && kind !== 'swim' && kind !== 'walk';
    d.exercises.push(cardioLine(kind, hard ? 'intervals' : 'after', knees));
    sessions--;
  }
  if (c.sauna) {
    plan
      .filter(isTraining)
      .slice(-3)
      .forEach((d) => d.exercises.push('Sauna: 10–15 min after training. Drink water before and after; get out if you feel dizzy'));
  }
}

/** The reasons behind the plan, so it isn't just a list of exercises. */
function whyNotes(goal: Goal, detailed: FitnessGoal, c: ReturnType<typeof cardioFor>): string[] {
  const out: string[] = [];
  out.push(
    goal === 'strength'
      ? 'Why low reps on the first lifts: heavy sets of 3–5 build strength best. The lighter work after builds the muscle that supports it.'
      : 'Why these reps: muscle grows across a wide range of reps as long as each set ends 1–3 reps short of failure. Heavier sets of 6–10 build strength too; lighter sets of 10–15 add volume without beating up your joints.'
  );
  out.push(
    'Why this split: research reviews find training each muscle about twice a week, with roughly 10–20 hard sets per muscle a week, builds more muscle than once a week. Your days are set up to hit that.'
  );
  if (detailed === 'shred' || detailed === 'leanMuscle') {
    out.push(
      'Why lift heavy while leaning out: heavy lifting tells your body to keep its muscle. The muscle is what shows once fat comes off; cardio and diet bring the fat down.'
    );
  }
  if (c.likes.length || !c.hates) {
    out.push(
      'Why cardio: a stronger heart and better recovery between sets, and it burns extra calories so you can eat enough to grow and still stay lean. Easy cardio (you can still talk) is most of it; intervals are the hard bits.'
    );
  } else {
    out.push('You don’t like cardio, so it’s just walking. 8,000–10,000 steps a day does a lot for your heart and keeps you lean.');
  }
  if (c.pool) out.push('Why swimming: it works your whole body with zero impact. Your gym has a pool, so swap any cardio day for easy laps when your legs are sore.');
  if (c.sauna) out.push('Why the sauna: it’s relaxing and may help recovery and heart health. Keep it to 10–15 min, skip it if you’re sick or feel off, and never use it to sweat out weight.');
  return out;
}

// ───────────────────── Editing a routine & tracking lifts ─────────────────────

/** The exercise name from a plan line, e.g. "Goblet squat · 3 × 10" -> "Goblet squat". */
export function exerciseName(line: string): string {
  return line.split(' · ')[0].trim();
}

/** Finishers, sprints, cooldowns, cardio and the sauna ride along at the end of a day; they aren't swappable exercises. */
export function isExtra(line: string): boolean {
  return /^(finisher|sprints|cooldown|cardio|sauna):/i.test(line.trim());
}

/** The exercises of a day you can swap or remove (not the finisher). */
export function editableExercises(day: WorkoutDay): string[] {
  return day.exercises.filter((l) => !isExtra(l)).map(exerciseName);
}

/** Movement pattern guesses for names that aren't in the library (ones people type themselves). */
const GUESS: [RegExp, Pattern][] = [
  [/hamstring curl|leg curl|nordic|lunge|split squat|step-?up/i, 'lunge'],
  // Before "incline" and "extension", which also name chest and leg moves.
  [/\bcurls?\b|bicep/i, 'biceps'],
  [/tricep/i, 'triceps'],
  [/deadlift|rdl|hip thrust|glute bridge|good morning|swing|back extension/i, 'hinge'],
  [/squat|leg press|leg extension|hack/i, 'squat'],
  [/face pull|rear/i, 'rear'],
  [/lateral|side raise|upright row/i, 'delts'],
  [/overhead|shoulder press|military|pike|arnold/i, 'vPush'],
  [/incline|fly|flye|pec deck/i, 'incline'],
  [/bench|chest press|push-?up|floor press|dip/i, 'hPush'],
  [/pull-?up|chin|pulldown|lat /i, 'vPull'],
  [/row/i, 'hPull'],
  [/triceps|pushdown|skull|extension|kickback/i, 'triceps'],
  [/curl/i, 'biceps'],
  [/calf|calves/i, 'calves'],
  [/plank|crunch|\babs?\b|core|leg raise|knee raise|dead bug|sit-?up|russian twist/i, 'core'],
  [/jump|throw|sprint|explosive|clean|snatch/i, 'power'],
];

function libraryEntry(name: string): { pattern: Pattern; ex: Ex } | null {
  for (const p of Object.keys(LIBRARY) as Pattern[]) {
    const ex = LIBRARY[p].find(([n]) => n.toLowerCase() === name.toLowerCase());
    if (ex) return { pattern: p, ex };
  }
  return null;
}

function patternOf(name: string): Pattern | null {
  return libraryEntry(name)?.pattern ?? GUESS.find(([re]) => re.test(name))?.[1] ?? null;
}

const LOADED: Equip[] = ['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell'];

/** Lifts you'd put a weight number on (bench, squat, rows…), not push-ups or planks. */
export function isWeighted(name: string): boolean {
  const known = libraryEntry(name);
  if (known) return known.ex[1].some((e) => LOADED.includes(e));
  if (/push-?ups?\b|\bplank|\bband\b|bodyweight|pull-?ups?\b|\bchin-?ups?\b|\bjump|\bsprint|\bwalk|\bstretch|backpack|\btowel|\bhold\b/i.test(name)) return false;
  return /barbell|dumbbell|kettlebell|machine|cable|smith|deadlift|bench|squat|press|row|curl|pulldown|extension|pushdown|raise|fly|thrust|lunge/i.test(name);
}

/** Short lift name: "Leg press (pain-free depth)" -> "Leg press". */
export function liftName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

const LIFT_ORDER: Pattern[] = ['squat', 'hPush', 'hinge', 'vPush', 'hPull', 'vPull', 'lunge', 'incline', 'delts', 'rear', 'biceps', 'triceps', 'calves', 'core', 'power'];

/** Weighted lifts in your routine, big ones first, each once. */
export function liftsInRoutine(days: WorkoutDay[]): string[] {
  const seen = new Map<string, Pattern | null>();
  for (const d of days) {
    for (const line of d.exercises) {
      if (isExtra(line)) continue;
      const name = exerciseName(line);
      if (!isWeighted(name)) continue;
      // Abs, calves and jumps aren't the lifts people chase PRs on.
      const p = patternOf(name);
      if (p === 'core' || p === 'calves' || p === 'power') continue;
      const short = liftName(name);
      if (!seen.has(short)) seen.set(short, p);
    }
  }
  const rank = (p: Pattern | null) => (p ? LIFT_ORDER.indexOf(p) : LIFT_ORDER.length);
  return [...seen.entries()].sort((a, b) => rank(a[1]) - rank(b[1])).map(([n]) => n);
}

export type SwapReason = 'hurts' | 'equipment' | 'hard' | 'easy' | 'bored';

function fits(ex: Ex, eq: Set<Equip>, injuries: Set<Injury>): boolean {
  return ex[1].every((n) => eq.has(n)) && !ex[2].some((i) => injuries.has(i));
}

/**
 * Exercises that work the same muscles as `name` and fit your equipment and
 * injuries, best first. Leaves out what's already on that day.
 */
export function swapChoices(name: string, a: Answers, day: WorkoutDay, week: WorkoutDay[], reason?: SwapReason): string[] {
  const pattern = patternOf(name);
  if (!pattern) return [];
  const eq = equipmentFor(a);
  const { set: injuries } = injuriesFor(a);
  const current = libraryEntry(name)?.ex;
  const today = new Set(editableExercises(day).map((n) => n.toLowerCase()));
  let pool = LIBRARY[pattern].filter((ex) => fits(ex, eq, injuries) && !today.has(ex[0].toLowerCase()));
  if (reason === 'hurts') pool = [...pool.filter((ex) => !ex[2].length), ...pool.filter((ex) => ex[2].length)];
  if (reason === 'equipment' && current) {
    const missing: Equip[] = current[1].filter((e) => e !== 'bench');
    pool = pool.filter((ex) => !ex[1].some((e) => missing.includes(e))).sort((x, y) => x[1].length - y[1].length);
  }
  if (reason === 'bored') {
    const used = new Set(week.flatMap(editableExercises).map((n) => n.toLowerCase()));
    pool = [...pool.filter((ex) => !used.has(ex[0].toLowerCase())), ...pool.filter((ex) => used.has(ex[0].toLowerCase()))];
  }
  if (reason === 'hard') pool = [...pool].reverse();
  return [...new Set(pool.map(([n]) => n))].slice(0, 5);
}

export const MUSCLE_GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Glutes & hamstrings', 'Abs', 'Calves'] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

const GROUP_PATTERNS: Record<MuscleGroup, Pattern[]> = {
  Chest: ['hPush', 'incline'],
  Back: ['hPull', 'vPull'],
  Shoulders: ['vPush', 'delts', 'rear'],
  Arms: ['biceps', 'triceps'],
  Legs: ['squat', 'lunge'],
  'Glutes & hamstrings': ['hinge'],
  Abs: ['core'],
  Calves: ['calves'],
};

/** Every exercise for a muscle group: the ones that fit someone's gear and injuries, then the rest. */
export function groupLibrary(group: MuscleGroup, a: Answers): { fits: string[]; others: string[] } {
  const eq = equipmentFor(a);
  const { set: injuries } = injuriesFor(a);
  const all = GROUP_PATTERNS[group].flatMap((p) => LIBRARY[p]);
  return { fits: all.filter((ex) => fits(ex, eq, injuries)).map(([n]) => n), others: all.filter((ex) => !fits(ex, eq, injuries)).map(([n]) => n) };
}

/** Exercises to add for a muscle group that fit you and aren't on that day yet. */
export function addChoices(group: MuscleGroup, a: Answers, day: WorkoutDay): string[] {
  const eq = equipmentFor(a);
  const { set: injuries } = injuriesFor(a);
  const today = new Set(editableExercises(day).map((n) => n.toLowerCase()));
  const names: string[] = [];
  // Take the best of each pattern in turn so "Arms" offers curls and triceps work.
  const pools = GROUP_PATTERNS[group].map((p) => LIBRARY[p].filter((ex) => fits(ex, eq, injuries) && !today.has(ex[0].toLowerCase())));
  for (let i = 0; names.length < 6 && pools.some((p) => p[i]); i++) {
    for (const p of pools) if (p[i] && !names.includes(p[i][0])) names.push(p[i][0]);
  }
  return names.slice(0, 6);
}

/** Sets, reps and rest for an exercise at a position in the day, matching how the plan was built. */
export function doseFor(a: Answers, index: number, name: string): string {
  const beginner = neverTrained(a) || /under 6|new|beginner/i.test(str(a, 'experience'));
  return dose(goalOf(a), index, beginner, name);
}

/** Cleans up an exercise someone typed: one line, no "·", sensible length. */
export function cleanExerciseName(text: string): string | null {
  const t = text.replace(/[·\n\r\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (t.length < 3 || !/[a-z]{3}/i.test(t)) return null;
  return t[0].toUpperCase() + t.slice(1);
}

/** Swap one exercise in a day for another, with sets and reps to match its spot. */
export function swapInDay(day: WorkoutDay, oldName: string, newName: string, a: Answers): WorkoutDay {
  let n = -1;
  const exercises = day.exercises.map((line) => {
    if (isExtra(line)) return line;
    n++;
    return exerciseName(line) === oldName ? `${newName} · ${doseFor(a, n, newName)}` : line;
  });
  return { ...day, exercises };
}

export function removeFromDay(day: WorkoutDay, name: string): WorkoutDay {
  const i = day.exercises.findIndex((l) => !isExtra(l) && exerciseName(l) === name);
  return i < 0 ? day : { ...day, exercises: day.exercises.filter((_, j) => j !== i) };
}

/** Adds an exercise after the others, before any finisher or cooldown. */
export function addToDay(day: WorkoutDay, name: string, a: Answers): WorkoutDay {
  const at = day.exercises.findIndex(isExtra);
  const index = editableExercises(day).length;
  const line = `${name} · ${doseFor(a, Math.max(index, 2), name)}`;
  const exercises = [...day.exercises];
  exercises.splice(at < 0 ? exercises.length : at, 0, line);
  return { ...day, exercises };
}
