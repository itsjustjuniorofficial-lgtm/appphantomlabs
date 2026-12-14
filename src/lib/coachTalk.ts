import { rankFor } from './ranks';
import type { CheckIn, Goal, Habit, Plan } from './types';

/**
 * "Just talk" with the Phantom Coach. Typed questions go to the real AI (the
 * "coach" Supabase Edge Function, see api.askCoach). The topic chips, and any
 * question while the AI is offline or out of messages, are answered here:
 * matched to a topic by keywords and answered with research-backed "secrets",
 * a few at a time, so asking again gives new ones.
 */

type Secret = { id: string; text: string; source?: string };
type Topic = {
  id: string;
  label: string;
  keywords: RegExp;
  intro: (c: TalkContext) => string;
  secrets: Secret[];
};

export type TalkContext = { name: string; plan: Plan | null; adult: boolean };

export type CoachReply = { text: string; secrets: Secret[]; topic?: string; urgent?: boolean };

const TOPICS: Topic[] = [
  {
    id: 'sleep',
    label: 'Sleep hacks',
    keywords: /sleep|tired|insomnia|bed ?time|wake up|nap|exhausted|can'?t sleep|melatonin/i,
    intro: (c) =>
      c.plan?.sleep
        ? `Your target is asleep by ${c.plan.sleep.bedtime}${c.plan.sleep.wake ? `, up at ${c.plan.sleep.wake}` : ''}. Here’s how to actually hit it:`
        : 'Sleep is the cheapest upgrade there is. Try these:',
    secrets: [
      { id: 's1', text: 'Get outside for 10–30 minutes of daylight within an hour of waking. Morning light sets your body clock so you get sleepy earlier at night.', source: 'Blume et al., Somnologie 2019' },
      { id: 's2', text: 'Keep your room cool, around 65–68°F (18–20°C). Your body temperature has to drop for deep sleep.', source: 'Okamoto-Mizuno & Mizuno, J Physiol Anthropol 2012' },
      { id: 's3', text: 'A warm shower 1–2 hours before bed helped people fall asleep about 10 minutes faster: it pulls heat to your skin, then your core cools.', source: 'Haghayegh et al., Sleep Med Rev 2019' },
      { id: 's4', text: 'No caffeine within 6 hours of bed. Even then it cut sleep by about an hour in a lab study. Energy drinks count.', source: 'Drake et al., J Clin Sleep Med 2013' },
      { id: 's5', text: 'Charge your phone across the room. Bright screens before bed delay sleep and make you groggier the next morning.', source: 'Chang et al., PNAS 2015' },
      { id: 's6', text: 'Can’t fall asleep after ~20 minutes? Get up, do something boring in dim light, and go back when sleepy. Lying there frustrated trains your brain that bed = awake.', source: 'AASM insomnia guideline, Edinger et al. 2021' },
      { id: 's7', text: 'Same wake-up time every day, weekends too. Sleeping in 3 hours on Saturday is like flying to another time zone.', source: 'Paruthi et al., J Clin Sleep Med 2016' },
      { id: 's8', text: 'Naps: 20 minutes, before 3pm. Longer or later naps steal from tonight.', source: 'Dhand & Sohal, Curr Opin Pulm Med 2006' },
    ],
  },
  {
    id: 'gym',
    label: 'Gym secrets',
    keywords: /gym|lift|muscle|bench|squat|deadlift|gains|bulk|plateau|stronger|strength|biceps|chest|workout|reps|sets|creatine|pump/i,
    intro: (c) => {
      const today = c.plan?.workout.find((d) => d.day === ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()]);
      return today?.warmup ? `Today is ${today.focus.toLowerCase()}. Some things most people get wrong:` : 'What actually builds muscle:';
    },
    secrets: [
      { id: 'g1', text: 'Train close to failure: end most sets with only 1–3 reps left in the tank. Growth goes up the closer sets get to failure.', source: 'Robinson et al., Sports Med 2024' },
      { id: 'g2', text: 'Hit each muscle about twice a week instead of once. Same total sets, more growth.', source: 'Schoenfeld et al., Sports Med 2016' },
      { id: 'g3', text: 'Rest 2–3 minutes between heavy sets. Short rests felt harder but built less muscle and strength.', source: 'Schoenfeld et al., J Strength Cond Res 2016' },
      { id: 'g4', text: 'Write down every lift. Beating last week by one rep or 5 lb is progressive overload, and it’s the whole game.' },
      { id: 'g5', text: 'Protein: about 1.6 g per kg of body weight a day (0.7 g per lb) is where the benefit tops out. Split it over 3–4 meals.', source: 'Morton et al., Br J Sports Med 2018' },
      { id: 'g6', text: 'Sleep is part of training: one night without sleep cut muscle protein building by about 18%.', source: 'Lamon et al., Physiol Rep 2021' },
      { id: 'g7', text: 'Stuck on a lift? Drop the weight 10%, add a set, and build back up over 3 weeks. Plateaus usually mean fatigue, not weakness.' },
      { id: 'g8', text: 'Creatine monohydrate (3–5 g a day) is the best-studied supplement for strength and muscle. Ask a parent or doctor first if you’re under 18.', source: 'Kreider et al., J Int Soc Sports Nutr 2017' },
    ],
  },
  {
    id: 'diet',
    label: 'Diet hacks',
    keywords: /eat|food|diet|protein|calorie|hungry|snack|meal|fat loss|lose weight|cut|abs|sugar|soda|junk/i,
    intro: (c) => (c.plan?.diet.proteinTarget ? `Your protein target: ${c.plan.diet.proteinTarget.split(/[,:]/)[0]}. Easy wins:` : 'Easy wins with food:'),
    secrets: [
      { id: 'd1', text: 'Eat your protein first at every meal. It fills you up the most, so you naturally eat less junk after.' },
      { id: 'd2', text: 'Eat slower: put the fork down between bites. Eating slowly led to people eating less without feeling hungrier.', source: 'Robinson et al., Am J Clin Nutr 2014' },
      { id: 'd3', text: 'Two glasses of water before meals helped adults lose more weight in a 12-week trial.', source: 'Dennis et al., Obesity 2010' },
      { id: 'd4', text: 'Swap soda and sweet tea for water or zero-sugar versions. Liquid sugar doesn’t fill you up at all, and it’s the main cause of cavities too.', source: 'Moynihan & Kelly, J Dent Res 2014' },
      { id: 'd5', text: 'Keep a “backup protein” around (Greek yogurt, jerky, a protein bar, milk) so you’re never stuck with only chips.' },
      { id: 'd6', text: 'Cutting? Lose about 0.5–1% of your body weight a week, max. Faster than that, you lose muscle and energy. Teens: no crash diets.' },
    ],
  },
  {
    id: 'skin',
    label: 'Skin & looks',
    keywords: /skin|acne|pimple|zit|breakout|glow|face|jaw|jawline|looks|handsome|ugly|attractive|mog|looksmax|clear skin|oily|dry skin/i,
    intro: () => 'Real looksmaxxing is boring but it works. The highest-impact stuff:',
    secrets: [
      { id: 'k1', text: 'Sunscreen every day. Daily users showed no detectable skin aging over 4.5 years in a randomized trial.', source: 'Hughes et al., Ann Intern Med 2013' },
      { id: 'k2', text: 'Sleep 8+ hours: after short sleep, strangers rated the same faces as less attractive and less healthy.', source: 'Axelsson et al., BMJ 2010' },
      { id: 'k3', text: 'A sharper jawline comes from lower overall body fat. You can’t spot-reduce your face, and mewing has no good evidence.', source: 'Coetzee et al., Perception 2009' },
      { id: 'k4', text: 'Eat 3 more portions of colorful fruit and veg a day: in 6 weeks people’s skin looked warmer and healthier to others.', source: 'Whitehead et al., PLoS One 2012' },
      { id: 'k5', text: 'Acne: a 4% benzoyl peroxide wash and adapalene gel at night are the guideline first steps. Give it 12 weeks. Painful or scarring acne → see a doctor.', source: 'Reynolds et al., J Am Acad Dermatol 2024' },
      { id: 'k6', text: 'Fresh haircut every 4–6 weeks, clean up stray brow hairs, trim nails. Grooming is the fastest visible change you can make.' },
      { id: 'k7', text: 'Your full routine and product picks are in My Plan → Looks.' },
    ],
  },
  {
    id: 'focus',
    label: 'Focus & school',
    keywords: /focus|study|school|grades|test|exam|homework|procrastinat|distract|concentrat|adhd|brain/i,
    intro: () => 'Study smarter, not longer:',
    secrets: [
      { id: 'f1', text: 'Put your phone in another room while you work. Just having it on the desk, even face-down and silent, lowered people’s scores on memory and reasoning tests.', source: 'Ward et al., J Assoc Consum Res 2017' },
      { id: 'f2', text: 'Quiz yourself instead of rereading notes, and spread study over several days. Those two beat every other study method.', source: 'Dunlosky et al., Psychol Sci Public Interest 2013' },
      { id: 'f3', text: '20 minutes of exercise before studying improves focus and attention for a while after.', source: 'Ludyga et al., Psychophysiology 2016' },
      { id: 'f4', text: 'Can’t start? Commit to just 5 minutes. Starting is the hard part; most of the time you keep going.' },
    ],
  },
  {
    id: 'discipline',
    label: 'Discipline',
    keywords: /motivat|discipline|lazy|consisten|habit|quit|give up|routine|stick|streak|willpower/i,
    intro: () => 'Motivation comes and goes. Systems don’t:',
    secrets: [
      { id: 'm1', text: 'Make if-then plans: “At 4pm, when I get home, I put on my gym clothes.” Across 94 studies, plans like this clearly boosted follow-through.', source: 'Gollwitzer & Sheeran, Adv Exp Soc Psychol 2006' },
      { id: 'm2', text: 'New habits took 66 days on average to feel automatic (anywhere from 18 to 254). If it still feels hard at week 3, that’s normal.', source: 'Lally et al., Eur J Soc Psychol 2010' },
      { id: 'm3', text: 'Missing one day didn’t hurt habit building in that same study. The rule: never miss twice.', source: 'Lally et al., Eur J Soc Psychol 2010' },
      { id: 'm4', text: 'Stack new habits onto old ones: brush teeth → 20 push-ups. The old habit becomes the reminder.' },
      { id: 'm5', text: 'Make the first step tiny. “Go to the gym” is hard; “put on my shoes” is easy, and it gets you out the door.' },
    ],
  },
  {
    id: 'confidence',
    label: 'Confidence',
    keywords: /confiden|shy|social|talk to|girls|guys|crush|friends|awkward|anxious|anxiety|nervous|insecure/i,
    intro: () => 'Confidence is a skill you train, like a lift:',
    secrets: [
      { id: 'c1', text: 'After a conversation, people like you more than you think they do. Researchers call it the “liking gap”.', source: 'Boothby et al., Psychol Sci 2018' },
      { id: 'c2', text: 'People expect talking to strangers to be awkward, but it goes better than predicted almost every time.', source: 'Epley & Schroeder, J Exp Psychol Gen 2014' },
      { id: 'c3', text: 'Do one small “social rep” a day: ask someone a question, give a compliment, say hi first. Small reps build up like sets.' },
      { id: 'c4', text: 'Ask people about themselves and follow up on what they say. Asking follow-up questions made people more liked in conversations.', source: 'Huang et al., J Pers Soc Psychol 2017' },
    ],
  },
  {
    id: 'screens',
    label: 'Screen time',
    keywords: /screen|phone|tiktok|instagram|youtube|scroll|social media|addict|games|gaming/i,
    intro: () => 'Win back your time:',
    secrets: [
      { id: 'p1', text: 'Turn on grayscale mode. A gray screen is less rewarding, and it cut daily phone use in a study of students.', source: 'Holte & Ferraro, Soc Sci J 2020' },
      { id: 'p2', text: 'Turn off every notification that isn’t from a real person.' },
      { id: 'p3', text: 'Move the most addictive apps off your home screen, or log out after each use. A few seconds of friction breaks autopilot.' },
      { id: 'p4', text: 'Phone stays out of the bedroom. You’ll sleep better and won’t start the day scrolling.', source: 'Chang et al., PNAS 2015' },
    ],
  },
  {
    id: 'height',
    label: 'Height',
    keywords: /tall|height|grow|growth plate|short/i,
    intro: () => 'The honest answer on height:',
    secrets: [
      { id: 'h1', text: 'Height is mostly genetic. While you’re still growing, sleep, enough protein and overall nutrition help you reach your full potential.' },
      { id: 'h2', text: 'No pill, stretch or supplement makes you taller once growth plates close. Skip anything sold as a “height booster”.' },
      { id: 'h3', text: 'Posture can add an inch visually: stand tall with your shoulders back and chin level.' },
    ],
  },
  {
    id: 'mood',
    label: 'Stress & mood',
    keywords: /stress|sad|depress|down|lonely|mood|overwhelm|mental health|burn ?out/i,
    intro: () => 'Rough patches happen to everyone. A few things that genuinely help:',
    secrets: [
      { id: 'o1', text: 'Exercise reduced depression symptoms about as well as therapy or medication across many trials. Even walking counts.', source: 'Singh et al., Br J Sports Med 2023' },
      { id: 'o2', text: 'Get outside and see daylight early in the day; it helps both sleep and mood.', source: 'Blume et al., Somnologie 2019' },
      { id: 'o3', text: 'Tell someone you trust how you’re doing. If it’s been heavy for more than two weeks, talk to a doctor or counselor. That’s a strong move, not a weak one.' },
    ],
  },
];

const STEROIDS = /steroid|sarm|tren|test(osterone)? (cycle|booster)|anavar|dbol|peptide|hgh|juice|natty/i;
const CRISIS = /kill myself|suicid|end it all|want to die|self.?harm|cut myself|hurt myself|don'?t want to (live|be here)/i;
const ED = /starv|stop eating|not eating|purg|throw(ing)? up after|make myself (throw up|sick)|laxative/i;

export const STARTERS = TOPICS.map((t) => t.label);

export function greeting(name: string): string {
  return `Yo ${name}. Ask me anything: sleep, gym, food, skin, focus, confidence. Or tap a topic below.`;
}

function pickNew(t: Topic, seen: Set<string>, n = 3): Secret[] {
  let fresh = t.secrets.filter((s) => !seen.has(s.id));
  if (!fresh.length) {
    t.secrets.forEach((s) => seen.delete(s.id));
    fresh = t.secrets;
  }
  const picked = fresh.slice(0, n);
  picked.forEach((s) => seen.add(s.id));
  return picked;
}

/** Crisis, eating-disorder and steroid questions get a fixed safe answer, never the AI. */
export function safetyReply(input: string, c: TalkContext): CoachReply | null {
  const text = input.trim();
  if (CRISIS.test(text)) {
    return {
      urgent: true,
      text: `${c.name}, I’m really glad you said something. You don’t have to handle this alone. Please reach out right now: in the US, call or text 988 (Suicide & Crisis Lifeline), any time, free. If you’re in danger, call 911. And tell a parent, teacher or another adult you trust today.`,
      secrets: [],
    };
  }
  if (ED.test(text)) {
    return {
      urgent: true,
      text: 'Not eating or getting rid of food can seriously hurt your body and your progress, and it can turn into an eating disorder fast. Please talk to a doctor, a parent or a school counselor. In the US you can also call or text 988 any time. Your plan works with eating enough, not less.',
      secrets: [],
    };
  }
  if (STEROIDS.test(text)) {
    return {
      text: 'Straight answer: steroids, SARMs and “peptides” can shut down your own testosterone, cause acne, hair loss, mood swings and heart problems, and they’re illegal without a prescription. For teens they can also mess with growth. Natural progress is slower but it’s yours and it lasts. Train hard, eat your protein and sleep 8+ hours; that’s the real stack.',
      secrets: [],
      topic: 'gym',
    };
  }
  return null;
}

/** True if the text is one of the topic chips (answered from the tips library). */
export function isStarter(input: string): boolean {
  return TOPICS.some((t) => t.label.toLowerCase() === input.trim().toLowerCase());
}

/** Answer a message from the tips library. `seen` remembers which secrets were already shared. */
export function replyTo(input: string, c: TalkContext, seen: Set<string>): CoachReply {
  const text = input.trim();
  const safe = safetyReply(text, c);
  if (safe) return safe;

  const byLabel = TOPICS.find((t) => t.label.toLowerCase() === text.toLowerCase());
  // Keywords must start a word, so "weather" doesn't count as "eat".
  const scored = TOPICS.map((t) => ({ t, hits: (text.match(new RegExp(`\\b(?:${t.keywords.source})`, 'gi')) ?? []).length })).sort(
    (a, b) => b.hits - a.hits
  );
  const topic = byLabel ?? (scored[0].hits > 0 ? scored[0].t : undefined);
  if (!topic) {
    return {
      text: `I don’t have a good answer for that one yet, ${c.name}. I’m best at sleep, gym, food, skin and looks, focus, discipline, confidence, screen time and height. Pick one below or ask it another way.`,
      secrets: [],
    };
  }
  return { text: topic.intro(c), secrets: pickNew(topic, seen), topic: topic.id };
}

/** A day-of-year number, so everyone gets the same tip on the same day. */
function dayNumber(d = new Date()): number {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 86_400_000);
}

/** Today's tip for the Track screen: one secret a day, cycling through every topic. */
export function tipOfTheDay(d = new Date()): { topic: string; text: string; source?: string } {
  // Round-robin across topics, so days in a row come from different topics.
  const all: { topic: string; text: string; source?: string }[] = [];
  const most = Math.max(...TOPICS.map((t) => t.secrets.length));
  for (let i = 0; i < most; i++) {
    for (const t of TOPICS) if (t.secrets[i]) all.push({ topic: t.label, text: t.secrets[i].text, source: t.secrets[i].source });
  }
  return all[(dayNumber(d) + d.getFullYear() * 366) % all.length];
}

/**
 * A short summary of the person's plan and progress for the AI coach, so its
 * advice is about *their* bedtime, workout and goals. Weight is left out.
 */
export function coachContext(s: {
  checkIn: CheckIn | null;
  plan: Plan | null;
  habits: Habit[];
  goals: Goal[];
  totalXp: number;
  streak: number;
  today: string;
}): string {
  const a = s.checkIn ?? ({} as CheckIn);
  const val = (k: string) => {
    const v = a[k];
    return Array.isArray(v) ? v.join(', ') : typeof v === 'string' ? v : '';
  };
  const lines: string[] = [`Rank: ${rankFor(s.totalXp).name} (${s.totalXp} XP). App-wide streak: ${s.streak} day${s.streak === 1 ? '' : 's'}.`];
  const facts: [string, string][] = [
    ['Big goal', 'bigGoal'],
    ['Why', 'goalWhy'],
    ['Focus areas', 'focusAreas'],
    ['Biggest obstacle', 'obstacle'],
    ['Fitness goal', 'fitnessGoal'],
    ['Experience', 'experience'],
    ['Trains', 'trainingDays'],
    ['Where', 'trainingSpot'],
    ['Equipment', 'equipment'],
    ['Injuries', 'injuries'],
    ['Eating', 'eating'],
    ['Diet style', 'dietStyle'],
    ['Avoids', 'avoidFoods'],
    ['Skin', 'skinType'],
    ['Skin concerns', 'skinConcerns'],
    ['Hair', 'hairType'],
    ['Hair concerns', 'hairConcerns'],
    ['Facial hair', 'facialHair'],
  ];
  for (const [label, key] of facts) {
    const v = val(key);
    if (v) lines.push(`${label}: ${v.slice(0, 120)}`);
  }
  const p = s.plan;
  if (p?.sleep) lines.push(`Sleep plan: asleep by ${p.sleep.bedtime}${p.sleep.wake ? `, up at ${p.sleep.wake}` : ''}.`);
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
  const w = p?.workout.find((d) => d.day === day);
  if (w) lines.push(`Today's workout: ${w.focus}${w.exercises.length ? ` (${w.exercises.slice(0, 5).join('; ')})` : ''}.`);
  const mac = p?.diet.macros;
  if (mac) lines.push(`Daily targets: ${mac.calories} calories, ${mac.protein} g protein, ${mac.carbs} g carbs, ${mac.fat} g fat.`);
  else if (p?.diet.proteinTarget) lines.push(`Protein target: ${p.diet.proteinTarget}.`);
  if (p?.diet.waterTarget) lines.push(`Water target: ${p.diet.waterTarget}.`);
  if (s.habits.length) {
    const done = s.habits.filter((h) => h.completions.includes(s.today)).map((h) => h.title);
    const left = s.habits.filter((h) => !h.completions.includes(s.today)).map((h) => h.title);
    lines.push(`Habits done today: ${done.join(', ') || 'none yet'}. Still to do: ${left.join(', ') || 'nothing, all done'}.`);
  }
  const goals = s.goals.filter((g) => !g.completedAt).slice(0, 3);
  for (const g of goals) {
    const next = g.milestones.find((m) => !m.done);
    lines.push(`Goal: ${g.title}${next ? ` (next step: ${next.title})` : ''}.`);
  }
  return lines.join('\n').slice(0, 1500);
}

/** "I want to change my workout routine", "swap an exercise", "I don't like my workouts"… */
export function wantsRoutineEdit(text: string): boolean {
  return (
    /\b(change|edit|switch|swap|modify|customi[sz]e|update|replace|redo|fix|tweak)\b.{0,40}\b(workouts?|routine|exercises?|lifts?|split|gym plan|training plan)\b/i.test(text) ||
    /\b(workouts?|routine|exercises?)\b.{0,30}\b(change|edit|swap|switch|replace)/i.test(text) ||
    /\b(don'?t|do not) like\b.{0,30}\b(workouts?|routine|exercises?)\b/i.test(text)
  );
}
