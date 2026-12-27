/**
 * First-line text filter that runs on the phone. It catches obvious problems
 * before a message is sent, but it is NOT enough on its own: once there is a
 * backend, every message must also be checked on the server (a moderation
 * model plus reports reviewed by people), because anything on the phone can
 * be bypassed.
 *
 * Rules (decided with the product owner):
 *  - chat: no swearing/slurs, no phone numbers, no emails, no links.
 *    Social handles ARE allowed, so people can shout themselves out.
 *  - bios: same, except links are allowed.
 */
export type ModerationResult = { ok: true } | { ok: false; reason: string };

// Keep this list short and obvious; the server-side check does the real work.
// prettier-ignore
const BLOCKED_WORDS = [
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'slut', 'whore', 'retard', 'faggot', 'nigger', 'nigga',
  'kys', 'kill yourself', 'porn', 'nudes', 'onlyfans',
];

const PHONE = /(\+?\d[\s.()-]?){9,}/;
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const LINK = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|gg|me|co|ly|app|xyz|tv)\b(\/\S*)?/i;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[0]/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/[^a-z\s]/g, '');
}

function hasBlockedWord(text: string): boolean {
  // Join runs of single letters so "f u c k" becomes "fuck".
  const norm = normalize(text).replace(/\b([a-z]) (?=[a-z]\b)/g, '$1');
  const words = norm.split(/\s+/);
  return BLOCKED_WORDS.some((w) =>
    // Phrases match anywhere; single words match at the start of a word ("shitty").
    w.includes(' ') ? norm.includes(w) : words.some((word) => word.startsWith(w))
  );
}

function common(text: string, maxLen: number): ModerationResult {
  const trimmed = text.trim();
  if (trimmed.length > maxLen) return { ok: false, reason: `Keep it under ${maxLen} characters.` };
  if (EMAIL.test(trimmed) || PHONE.test(trimmed)) {
    return { ok: false, reason: "For everyone's safety, don't share phone numbers or emails." };
  }
  if (hasBlockedWord(trimmed)) return { ok: false, reason: 'That breaks the community guidelines. Keep it respectful.' };
  if (/(.)\1{9,}/.test(trimmed)) return { ok: false, reason: 'Please avoid spam.' };
  return { ok: true };
}

export function checkMessage(text: string): ModerationResult {
  if (!text.trim()) return { ok: false, reason: 'Message is empty.' };
  const base = common(text, 500);
  if (!base.ok) return base;
  if (LINK.test(text)) return { ok: false, reason: "Links aren't allowed in chat. You can put them in your bio." };
  return base;
}

export function checkBio(text: string): ModerationResult {
  return common(text, 160);
}

export const COMMUNITY_GUIDELINES = [
  'Lift people up. No insults, slurs or bullying.',
  'No phone numbers, emails or links. Handles are fine.',
  'No sexual content, no spam, no selling.',
  'No rating faces or bodies, and no steroids, peptides or crash diets.',
  'Talking about self-harm? Please reach out: call or text 988 (US).',
];
