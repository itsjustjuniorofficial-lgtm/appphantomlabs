import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

/** Remembers, on this device, that someone closed a card. `hidden` is true until that's known, so nothing flashes. */
export function useHidden(card: string, userId: string | undefined) {
  const key = userId ? `phantom.hidden.${card}.${userId}` : null;
  const [known, setKnown] = useState<{ key: string; hidden: boolean } | null>(null);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    AsyncStorage.getItem(key)
      .catch(() => null)
      .then((v) => alive && setKnown({ key, hidden: v === '1' }));
    return () => {
      alive = false;
    };
  }, [key]);
  const hide = () => {
    if (!key) return;
    setKnown({ key, hidden: true });
    AsyncStorage.setItem(key, '1').catch(() => {});
  };
  return { hidden: !known || known.key !== key || known.hidden, hide };
}
