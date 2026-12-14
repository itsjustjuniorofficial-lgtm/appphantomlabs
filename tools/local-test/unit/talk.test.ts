import { replyTo } from '../../../src/lib/coachTalk';
const c = { name: 'Sam', plan: null, adult: false };
for (const q of ['whats the weather', 'how do i eat more protein', 'i cant sleep at night', 'my bench is stuck', 'how to get taller', 'i get distracted by my phone when studying', 'how do i talk to girls', 'i feel lazy every day', 'clear skin tips', 'is creatine safe'])
  console.log(q.padEnd(45), '→', replyTo(q, c, new Set()).topic ?? 'fallback');
