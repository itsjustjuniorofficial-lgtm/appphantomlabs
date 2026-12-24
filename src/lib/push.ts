import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as api from './api';

/**
 * Phone reminders for the website (web push). The `push` Edge Function sends
 * them; when and to whom is decided in SQL (push_claim). iPhones only allow
 * this for websites added to the Home Screen (iOS 16.4 or newer), and only ask
 * for permission after a tap.
 */
export type PushState =
  /** iPhone in the browser: has to be added to the Home Screen first. */
  | 'home-screen'
  /** This browser can't do it. */
  | 'unsupported'
  /** The person said no in the browser's own pop-up. */
  | 'blocked'
  | 'off'
  | 'on';

const flag = (me: string) => `phantom.push.${me}`;
const remembers = async (me: string) => (await AsyncStorage.getItem(flag(me)).catch(() => null)) === '1';

function isIos() {
  const n = navigator;
  return /iPhone|iPad|iPod/.test(n.userAgent) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1);
}
function onHomeScreen() {
  return !!(navigator as { standalone?: boolean }).standalone || !!window.matchMedia?.('(display-mode: standalone)').matches;
}

/** The website's folder ("/" or "/appphantomlabs/"), from the tags tools/pwa.mjs adds. */
function home(): URL | null {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  return link ? new URL('.', link.href) : null;
}

export async function pushState(me: string): Promise<PushState> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'unsupported';
  if (isIos() && !onHomeScreen()) return 'home-screen';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window) || !home()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted' || !(await remembers(me))) return 'off';
  const reg = await navigator.serviceWorker.getRegistration(home()!.href);
  return (await reg?.pushManager.getSubscription()) ? 'on' : 'off';
}

function bytes(key: string): Uint8Array<ArrayBuffer> {
  const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function save(sub: PushSubscription) {
  const j = sub.toJSON();
  if (!j.endpoint || !j.keys?.p256dh || !j.keys.auth) throw new api.ApiError('This browser’s notifications aren’t supported.');
  await api.pushOn(j.endpoint, j.keys.p256dh, j.keys.auth, Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC');
}

/** Call it straight from a tap: phones only show their permission pop-up then. */
export async function turnOnPush(me: string): Promise<PushState> {
  const allowed = await Notification.requestPermission();
  if (allowed !== 'granted') return allowed === 'denied' ? 'blocked' : 'off';
  const key = await api.pushKey();
  if (!key) throw new api.ApiError('Reminders aren’t switched on yet. They’re coming soon.');
  const base = home()!;
  await navigator.serviceWorker.register(new URL('sw.js', base).href, { scope: base.pathname });
  const reg = await navigator.serviceWorker.ready;
  const opts = { userVisibleOnly: true, applicationServerKey: bytes(key) };
  let sub: PushSubscription;
  try {
    sub = await reg.pushManager.subscribe(opts);
  } catch {
    // Left over from other signing keys: drop it and start fresh.
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    sub = await reg.pushManager.subscribe(opts);
  }
  await save(sub);
  await AsyncStorage.setItem(flag(me), '1').catch(() => {});
  return 'on';
}

export async function turnOffPush(me: string): Promise<void> {
  await AsyncStorage.removeItem(flag(me)).catch(() => {});
  if (Platform.OS !== 'web' || !('serviceWorker' in navigator)) return;
  const at = home();
  const reg = at ? await navigator.serviceWorker.getRegistration(at.href) : undefined;
  const sub = await reg?.pushManager?.getSubscription();
  if (!sub) return;
  await api.pushOff(sub.endpoint).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

/** Once per app start: keeps the time zone and the phone's address up to date. */
export async function refreshPush(me: string): Promise<void> {
  if (Platform.OS !== 'web' || (await pushState(me)) !== 'on') return;
  const reg = await navigator.serviceWorker.getRegistration(home()!.href);
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await save(sub);
}

const hideKey = (me: string) => `phantom.pushCardHidden.${me}`;
export const pushCardHidden = async (me: string) => (await AsyncStorage.getItem(hideKey(me)).catch(() => null)) === '1';
export const hidePushCard = (me: string) => AsyncStorage.setItem(hideKey(me), '1').catch(() => {});
