import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

/**
 * Nothing goes to the AI company until the person says yes (Apple's rule
 * 5.1.2(i), and fair anyway). Kept per account on this device.
 */
export type AiAnswer = 'yes' | 'no';
const keyOf = (userId: string) => `phantom.aiOk.${userId}`;

// Shared, so the switch in Settings and the coach always agree.
const answers = new Map<string, AiAnswer | null>();
const listeners = new Set<() => void>();
const put = (userId: string, a: AiAnswer | null) => {
  answers.set(userId, a);
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** undefined while loading, null if they haven't been asked. */
export function useAiConsent(userId: string | undefined): [AiAnswer | null | undefined, (a: AiAnswer) => void] {
  const read = () => (userId ? answers.get(userId) : undefined);
  const answer = useSyncExternalStore(subscribe, read, read);
  useEffect(() => {
    if (!userId || answers.has(userId)) return;
    AsyncStorage.getItem(keyOf(userId))
      .then((v) => put(userId, v === 'yes' || v === 'no' ? v : null))
      .catch(() => put(userId, null));
  }, [userId]);
  const save = useCallback(
    (a: AiAnswer) => {
      if (!userId) return;
      put(userId, a);
      AsyncStorage.setItem(keyOf(userId), a).catch(() => {});
    },
    [userId]
  );
  return [answer, save];
}
