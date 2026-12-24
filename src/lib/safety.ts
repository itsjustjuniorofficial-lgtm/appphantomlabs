/**
 * When someone types that they want to hurt themselves, or about starving or
 * purging, they get help right away (Community shows it only to them). This
 * runs on their own phone: nobody is told and nothing extra is stored.
 */
const CRISIS = /kill(ing)? my ?self|suicid|end it all|want to die|wanna die|self.?harm|cut(ting)? myself|hurt(ing)? myself|don'?t want to (live|be here)|(gonna|wanna|imma|want to|going to|i'?ll|should) kms\b/i;
const EATING = /starv(e|ing) myself|stop(ped)? eating|not eating|purg(e|ing)|throw(ing)? up after|make myself (throw up|sick)|laxative/i;

export function helpFor(text: string): string | null {
  const t = text.replace(/’/g, "'");
  if (CRISIS.test(t)) {
    return 'You don’t have to handle this alone. In the US, call or text 988 (Suicide & Crisis Lifeline), any time, free. If you’re in danger, call 911 or your local emergency number. And tell a parent, teacher or another adult you trust today.';
  }
  if (EATING.test(t)) {
    return 'Not eating or getting rid of food can seriously hurt you, fast. Please talk to a doctor, a parent or a school counselor. In the US you can also call or text 988 any time.';
  }
  return null;
}
