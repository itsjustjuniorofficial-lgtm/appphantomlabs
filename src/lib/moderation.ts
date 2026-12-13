/**
 * First-line chat filter that runs on the phone. It catches obvious problems
 * before a message is sent, but it is NOT enough on its own: once there is a
 * backend, every message must also be checked on the server (a moderation
 * model plus reports reviewed by people), because anything on the phone can
 * be bypassed.
 */
export type ModerationResult = { ok: true } | { ok: false; reason: string };

// Keep this list short and obvious; the server-side check does the real work.
const BLOCKED_WORDS = [
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'slut', 'whore', 'retard', 'faggot', 'nigger', 'nigga',
  'kys', 'kill yourself', 'porn', 'nudes', 'onlyfans',
];

const PHONE = /(\+?\d[\s.-]?){9,}/;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/;
const LINK = /(https?:\/\/|www\.)\S+/i;
const SOCIAL = /\b(snap(chat)?|insta(gram)?|ig|discord|telegram|whatsapp|kik)\b.{0,12}[:@]/i;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[0@]/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/[^a-z\s]/g, '');
}

export function checkMessage(text: string): ModerationResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, reason: 'Message is empty.' };
  if (trimmed.length > 500) return { ok: false, reason: 'Keep messages under 500 characters.' };

  if (EMAIL.test(trimmed) || PHONE.test(trimmed) || SOCIAL.test(trimmed)) {
    return { ok: false, reason: "For everyone's safety, don't share contact info or social handles here." };
  }
  if (LINK.test(trimmed)) return { ok: false, reason: "Links aren't allowed in community chat yet." };

  const norm = normalize(trimmed);
  const squashed = norm.replace(/\s/g, '');
  for (const w of BLOCKED_WORDS) {
    if (norm.includes(w) || squashed.includes(w.replace(/\s/g, ''))) {
      return { ok: false, reason: 'That message breaks the community guidelines. Keep it respectful.' };
    }
  }
  if (/(.)\1{9,}/.test(trimmed)) return { ok: false, reason: 'Please avoid spam.' };
  return { ok: true };
}

export const COMMUNITY_GUIDELINES = [
  'Lift people up. No insults, slurs or bullying.',
  "No sharing contact info, socials or where you live.",
  'No sexual content, no spam, no selling.',
  'Talking about self-harm? Please reach out: call or text 988 (US).',
];
