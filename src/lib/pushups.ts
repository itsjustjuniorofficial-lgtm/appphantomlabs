/**
 * Counting push-ups for a challenge. The phone lies on the floor under your
 * face; the front camera sees your face get bigger on the way down and smaller
 * on the way up. It all happens on the phone. Without a camera, you tap the
 * screen with your nose on every rep.
 */

/** What the camera saw: how wide the face is (0 to 1 of the picture), or null for no face. */
export type Look = { size: number | null; flat: boolean; t: number };
export type Phase = 'ready' | 'up' | 'down';
export type Count = { phase: Phase; reps: number; hint: string };

const GET_READY = 'Get in position: arms straight, face over the phone.';
const DOWN = 1.45; // this much bigger than at the top = chest near the floor
const CLOSE = 1.22; // big enough that losing the face means it's too close to see
const UP = 1.18;
const MIN_REP = 700; // ms; nobody does real ones faster

/** Counts push-ups from what the camera sees. Pure, so it can be tested. */
export function pushupCounter() {
  let phase: Phase = 'ready';
  let reps = 0;
  let hint = GET_READY;
  let top = 0; // face size with arms straight
  let steady: Look[] = [];
  let peak = 0;
  let last = 0; // last size seen
  let seenAt = 0;
  let downAt = 0;
  let repAt = -MIN_REP;

  function start(l: Look) {
    // Holding still at the top for a second tells us how big the face is there.
    steady = [...steady.filter((s) => l.t - s.t < 1000), l];
    const sizes = steady.map((s) => s.size!);
    const max = Math.max(...sizes);
    if (l.t - steady[0].t < 850 || steady.length < 5) return;
    if (max / Math.min(...sizes) > 1.15) return;
    top = sizes.reduce((a, b) => a + b, 0) / sizes.length;
    phase = 'up';
    peak = 0;
    hint = 'Go! Chest to the phone.';
  }

  function feed(l: Look): Count {
    if (!l.flat) {
      // Picking the phone up and moving it to your face doesn't count.
      phase = 'ready';
      steady = [];
      hint = 'Put the phone flat on the floor, screen up.';
      return { phase, reps, hint };
    }
    if (hint.startsWith('Put the phone')) hint = GET_READY;
    seenAt ||= l.t;
    const gone = l.t - seenAt;
    if (l.size !== null) {
      seenAt = l.t;
      last = l.size;
    }
    if (phase === 'ready') {
      if (l.size !== null) start(l);
      else if (gone > 1500) {
        steady = [];
        hint = 'I can’t see your face. Slide the phone under it.';
      }
      return { phase, reps, hint };
    }
    if (l.size === null) {
      if (phase === 'up' && last > top * CLOSE && gone > 100 && gone < 1500) {
        phase = 'down';
        downAt = l.t;
        hint = 'Push!';
      } else if (gone > 5000) {
        phase = 'ready';
        steady = [];
        hint = 'I lost you. Get back over the phone.';
      }
      return { phase, reps, hint };
    }
    if (phase === 'up') {
      peak = Math.max(peak, l.size);
      if (l.size >= top * DOWN) {
        phase = 'down';
        downAt = l.t;
        hint = 'Push!';
      } else if (l.size < top * 1.1) {
        if (peak > top * 1.22) hint = 'Lower. Chest to the phone.';
        peak = 0;
        // Arms and hips shift a little from rep to rep.
        top = top * 0.95 + l.size * 0.05;
      }
    } else if (l.size <= top * UP && l.t - downAt >= 200) {
      phase = 'up';
      peak = 0;
      if (l.t - repAt >= MIN_REP) {
        reps++;
        repAt = l.t;
        hint = 'Good. Again.';
      } else hint = 'Slower. Full reps.';
    }
    return { phase, reps, hint };
  }

  return { feed };
}

/** Nose taps: one a rep, no faster than a person can do push-ups. */
export function tapCounter() {
  let reps = 0;
  let at = -Infinity;
  return (t: number): Count => {
    if (t - at < 900) return { phase: 'up', reps, hint: 'Slower. Full reps.' };
    at = t;
    reps++;
    return { phase: 'up', reps, hint: 'Good. Again.' };
  };
}

/** What you hear at each rep. `left`: how many the challenge still needed when you got down. */
export function cheer(reps: number, left: number): string {
  if (reps === left) return `${reps}. That’s the challenge. Done.`;
  if (left - reps === 1) return 'One more!';
  if (left - reps === 3) return `${reps}. Three to go.`;
  if (reps % 10 === 0) return `${reps}. Keep going.`;
  return String(reps);
}
