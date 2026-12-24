import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(new URL('../../../package.json', import.meta.url));
const { PostgrestClient } = require('@supabase/postgrest-js');

const SECRET = 'local-test-secret-that-is-at-least-32-chars-long';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt(sub) {
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ sub, role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 });
  const sig = crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}
const as = (sub) => new PostgrestClient('http://localhost:3999', { headers: { Authorization: `Bearer ${jwt(sub)}` } });
const AMY = '11111111-1111-1111-1111-111111111111', EVE = '33333333-3333-3333-3333-333333333333';
const amy = as(AMY), eve = as(EVE);
let failures = 0;
const check = (label, ok, extra = '') => { console.log(ok ? 'PASS' : 'FAIL', label, extra); if (!ok) failures++; };
const must = (r, label) => { if (r.error) { console.log('FAIL', label, r.error.message); failures++; } return r; };

const PROFILE_COLUMNS = 'id, username, display_name, avatar_url, bio, total_xp, created_at';
const MESSAGE_COLUMNS = 'id, body, created_at, user_id, author:profiles!messages_user_id_fkey(username, avatar_url, total_xp)';
const today = new Date().toISOString().slice(0, 10);

must(await amy.rpc('create_profile', { p_username: 'og.phantom', p_display_name: 'Phantom', p_birthdate: '2009-03-15' }), 'amy create_profile');
must(await eve.rpc('create_profile', { p_username: 'eve.lifts', p_display_name: 'Eve', p_birthdate: '2000-01-01' }), 'eve create_profile');
const taken = await eve.rpc('create_profile', { p_username: 'og.phantom', p_display_name: 'X', p_birthdate: '2000-01-01' });
check('duplicate profile rejected', !!taken.error, taken.error?.message);

const me = must(await amy.from('profiles').select(PROFILE_COLUMNS).eq('id', AMY).maybeSingle(), 'loadMe profile');
const priv = must(await amy.from('private_profiles').select('birthdate, weekly_reminder').eq('id', AMY).maybeSingle(), 'loadMe private');
check('loadMe', me.data?.username === 'og.phantom' && priv.data?.birthdate === '2009-03-15');

// workouts: readable (empty) and not writable directly
const wl = await amy.from('workout_logs').select('day, focus, primary_muscles, secondary_muscles').order('day');
check('workout_logs readable', !wl.error && wl.data.length === 0, wl.error?.message);
const wlIns = await amy.from('workout_logs').insert({ day: today, focus: 'x', primary_muscles: ['chest'] });
check('workout_logs direct insert denied', !!wlIns.error, wlIns.error?.message);

// check-in + starter habits + goal
must(await amy.from('check_ins').insert({ answers: { sleep: '5–6' }, plan: { workout: [] } }), 'saveCheckIn');
must(await amy.from('habits').insert([
  { title: 'In bed by 11pm', icon: 'moon-outline', difficulty: 'medium', proof_prompt: null },
  { title: 'Gym', icon: 'barbell-outline', difficulty: 'hard', proof_prompt: 'Are you at the gym?' },
]), 'addHabits');
const g = must(await amy.from('goals').insert({ title: 'Run a 5K', why: null }).select('id').single(), 'addGoal');
must(await amy.from('milestones').insert([{ goal_id: g.data.id, title: '1 mile', position: 0 }, { goal_id: g.data.id, title: '5K', position: 1 }]), 'addMilestones');

// loadMyData queries
const [ci, hb, hc, gl, xp, wr] = await Promise.all([
  amy.from('check_ins').select('answers, plan, created_at').order('created_at', { ascending: false }).limit(1),
  amy.from('habits').select('id, title, icon, difficulty, proof_prompt, created_at').is('archived_at', null).order('created_at'),
  amy.from('habit_completions').select('habit_id, day, proof_path').gte('day', '2026-01-01'),
  amy.from('goals').select('id, title, why, created_at, completed_at, milestones(id, title, done, position)').order('created_at'),
  amy.from('xp_events').select('id, amount, reason, ref, created_at').gte('created_at', '2026-01-01').order('created_at'),
  amy.from('weekly_reviews').select('*').order('week_key'),
]);
[ci, hb, hc, gl, xp, wr].forEach((r, i) => must(r, 'loadMyData query ' + i));
check('goal with embedded milestones', gl.data?.[0]?.milestones?.length === 2);
check('first check-in XP', xp.data?.[0]?.amount === 50);

const bed = hb.data.find((h) => h.title === 'In bed by 11pm'), gym = hb.data.find((h) => h.title === 'Gym');
const t1 = must(await amy.rpc('toggle_habit', { p_habit_id: bed.id, p_day: today, p_proof_path: null }), 'toggle bed');
check('toggle returns done', t1.data === 'done', t1.data);
const t2 = await amy.rpc('toggle_habit', { p_habit_id: gym.id, p_day: today, p_proof_path: null });
check('gym needs photo', t2.data === 'needs-photo', t2.data);
const eveToggle = await eve.rpc('toggle_habit', { p_habit_id: bed.id, p_day: today, p_proof_path: null });
check("eve can't toggle amy's habit", !!eveToggle.error, eveToggle.error?.message);
const diff = await amy.from('habits').update({ difficulty: 'hard' }).eq('id', bed.id);
check('difficulty editable', !diff.error, diff.error?.message);
must(await amy.from('habits').update({ archived_at: new Date().toISOString() }).in('id', []), 'archive (empty)');

for (const m of gl.data[0].milestones) must(await amy.rpc('toggle_milestone', { p_milestone_id: m.id }), 'toggle milestone');
const monday = (() => { const d = new Date(); const off = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - off); return d.toISOString().slice(0, 10); })();
must(await amy.rpc('submit_weekly_review', { p_week_key: monday, p_feeling: 'Good', p_adjustment: 'Keep everything', p_note: '', p_completion_rate: 0.5, p_removed: [], p_added: [] }), 'weekly review');

const after = await amy.from('profiles').select('total_xp').eq('id', AMY).single();
check('total XP = 50+20+50+50+50 = 220 (no bonus for a same-day goal)', after.data.total_xp === 220, after.data.total_xp);

// leaderboard
const lb = must(await eve.rpc('leaderboard', { p_period: 'day' }), 'leaderboard');
check('leaderboard shape', lb.data?.[0]?.username === 'og.phantom' && Number(lb.data[0].xp) === 220, JSON.stringify(lb.data));
const mp = must(await eve.rpc('my_place', { p_period: 'week' }).single(), 'my_place');
check('eve place 2 with 0 XP', Number(mp.data.place) === 2 && Number(mp.data.xp) === 0, JSON.stringify(mp.data));

// community
const posted = must(await amy.from('messages').insert({ body: 'Day 1! ig @og.phantom' }).select(MESSAGE_COLUMNS).single(), 'postMessage');
check('message embeds author', posted.data?.author?.username === 'og.phantom', JSON.stringify(posted.data));
const bad = await amy.from('messages').insert({ body: 'go to www.site.com' }).select(MESSAGE_COLUMNS).single();
check('link rejected with readable reason', bad.error?.message?.startsWith("Links aren't allowed"), bad.error?.message);
const msgs = must(await eve.from('messages').select(MESSAGE_COLUMNS).order('created_at', { ascending: false }).limit(100), 'loadMessages');
check('eve sees message', msgs.data.length === 1);
must(await eve.from('message_reports').insert({ message_id: posted.data.id, reason: 'other' }), 'report');
const msgs2 = await eve.from('messages').select(MESSAGE_COLUMNS).limit(100);
check('reported message hidden for reporter', msgs2.data.length === 0);

// profiles
const pub = must(await eve.from('profiles').select(PROFILE_COLUMNS).eq('username', 'og.phantom').maybeSingle(), 'getProfileByUsername');
check('eve sees amy public profile', pub.data?.total_xp === 220);
const bio = await amy.from('profiles').update({ bio: 'email me amy@gmail.com' }).eq('id', AMY);
check('bio email rejected', !!bio.error, bio.error?.message);
must(await amy.from('profiles').update({ bio: 'ig @og.phantom · phantomlabs.app' }).eq('id', AMY), 'bio ok');
must(await amy.from('private_profiles').update({ weekly_reminder: false }).eq('id', AMY), 'setWeeklyReminder');
const evePriv = await eve.from('private_profiles').select('birthdate').eq('id', AMY);
check("eve can't read amy's birthday", evePriv.data?.length === 0);

// delete
must(await eve.rpc('delete_my_account'), 'delete account');
const gone = await amy.from('profiles').select('id').eq('username', 'eve.lifts');
check('deleted account gone', gone.data?.length === 0);

// Last, because it adds 35 XP.
const wlDone = await amy.rpc('log_workout', { p_day: today, p_focus: 'Push', p_primary: ['chest'], p_secondary: [], p_proof_path: null });
check('log_workout works without a photo', wlDone.data === 'done', JSON.stringify(wlDone));

console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
