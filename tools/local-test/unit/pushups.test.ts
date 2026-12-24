// Wake-up push-ups: counting real reps, and when the app is locked.
import { cheer, isLocked, pushupCounter, PUSHUP_XP, tapCounter, type Look } from '../../../src/lib/pushups';
import { readFileSync } from 'fs';

let bad = 0;
const ok = (name: string, cond: boolean, extra: unknown = '') => { if (!cond) bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name, cond ? '' : extra); };

/** Plays face sizes at 14 pictures a second. [size or null, seconds] moves smoothly to the size. */
function play(steps: [number | null, number][], opts: { flat?: (t: number) => boolean; noise?: number; blindAbove?: number } = {}) {
  const c = pushupCounter();
  let t = 1000, from = 0.25, out = { phase: 'ready', reps: 0, hint: '' } as ReturnType<typeof c.feed>;
  const hints = new Set<string>();
  let n = 0;
  for (const [to, sec] of steps) {
    const frames = Math.round(sec * 14);
    for (let i = 1; i <= frames; i++) {
      t += 1000 / 14;
      const s = to === null ? null : (from + ((to - from) * i) / frames) * (1 + (opts.noise ?? 0) * Math.sin(++n * 2.4));
      const size = s !== null && opts.blindAbove && s > opts.blindAbove ? null : s;
      out = c.feed({ size, flat: opts.flat?.(t) ?? true, t } as Look);
      hints.add(out.hint);
    }
    if (to !== null) from = to;
  }
  return { ...out, hints: [...hints] };
}
const rep = (down = 0.5, up = 0.25, sec = 0.6): [number, number][] => [[down, sec], [up, sec]];
const reps = (n: number, ...a: Parameters<typeof rep>) => Array.from({ length: n }, () => rep(...a)).flat();

ok('10 normal push-ups count 10', play([[0.25, 1.5], ...reps(10)]).reps === 10, play([[0.25, 1.5], ...reps(10)]));
ok('a shaky picture still counts 10', play([[0.25, 1.5], ...reps(10)], { noise: 0.05 }).reps === 10, play([[0.25, 1.5], ...reps(10)], { noise: 0.05 }).reps);
ok('too close for the camera at the bottom: still 10', play([[0.25, 1.5], ...reps(10, 0.7)], { blindAbove: 0.34 }).reps === 10, play([[0.25, 1.5], ...reps(10, 0.7)], { blindAbove: 0.34 }).reps);
ok('slow ones count', play([[0.25, 1.5], ...reps(3, 0.5, 0.25, 2)]).reps === 3);
ok('a hold at the bottom is one rep', play([[0.25, 1.5], [0.5, 0.6], [0.5, 3], [0.25, 0.6]]).reps === 1);
const half = play([[0.25, 1.5], ...reps(5, 0.33)]);
ok('half reps don’t count, and it says so', half.reps === 0 && half.hints.some((h) => /Lower/.test(h)), half);
ok('head bobs faster than a push-up don’t all count', play([[0.25, 1.5], ...reps(20, 0.5, 0.25, 0.15)]).reps <= 9, play([[0.25, 1.5], ...reps(20, 0.5, 0.25, 0.15)]).reps);
const held = play([[0.25, 1.5], ...reps(10)], { flat: () => false });
ok('phone in the hand: nothing counts', held.reps === 0 && /flat on the floor/.test(held.hint), held);
ok('picked up halfway keeps the count so far', play([[0.25, 1.5], ...reps(10)], { flat: (t) => t < 1000 + 1500 + 1200 * 4 + 100 }).reps === 4);
ok('walking away and coming back isn’t a rep', play([[0.25, 1.5], ...reps(2), [null, 8], [0.25, 1.5], ...reps(1)]).reps === 3);
ok('covering the camera isn’t a rep', play([[0.25, 1.5], [null, 1], [0.25, 1], [null, 1], [0.25, 1]]).reps === 0);
ok('no face: says so', /can’t see your face/.test(play([[null, 3]]).hint));

const tap = tapCounter();
let last = tap(0);
for (const t of [100, 200, 300, 1000, 1100, 2000]) last = tap(t);
ok('fast finger taps don’t count', last.reps === 3, last);

ok('coach lines', [cheer(5, 10), cheer(7, 10), cheer(9, 10), cheer(4, 10)].join('|') === '5. Halfway.|7. Three to go.|One more!|4' && /You’re up/.test(cheer(10, 10)));

const at = (h: number) => new Date(2026, 11, 24, h, 5);
const on = { on: true, reps: 10 };
ok('locked in the morning only', isLocked(on, null, at(7)) && !isLocked(on, null, at(3)) && !isLocked(on, null, at(12)) && !isLocked({ on: false, reps: 10 }, null, at(7)));
ok('open once done, locked again the next day', !isLocked(on, '2026-12-24', at(7)) && isLocked(on, '2026-12-23', at(7)));

const sql = readFileSync(process.cwd().replace(/\/tools\/local-test.*$/, '') + '/supabase/migrations/20261227000000_workouts_pushups.sql', 'utf8');
ok('XP matches the SQL', sql.includes(`award_xp(me, ${PUSHUP_XP}, p_reps`));

console.log(bad ? `${bad} failed` : 'ALL PASSED');
if (bad) process.exit(1);
