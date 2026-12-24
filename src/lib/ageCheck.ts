import * as AgeRange from 'expo-age-range';
import { Platform } from 'react-native';
import { MIN_AGE } from './types';

/**
 * Some places (Texas so far) make apps check the age group of the Apple Account.
 * Apple says who that covers, so nobody else sees an extra question. It only
 * works once the app has Apple's "Declared Age Range" capability
 * (docs/APPSTORE.md); until then, and on older iPhones, this returns null and
 * the birthday they type is what counts.
 */
export type StoreAge = 'under-13' | 'teen' | 'adult';

export function ageGroup(r: { lowerBound?: number | null; upperBound?: number | null }): StoreAge | null {
  if (r.lowerBound == null && r.upperBound == null) return null;
  const low = r.lowerBound ?? 0;
  if (low >= 18) return 'adult';
  return low >= MIN_AGE ? 'teen' : 'under-13';
}

export async function storeAge(): Promise<StoreAge | null> {
  if (Platform.OS !== 'ios') return null;
  try {
    const rules = await AgeRange.getRequiredRegulatoryFeaturesAsync();
    const needed = rules ? rules.includes('declaredAgeRangeRequired') : (await AgeRange.isEligibleForAgeFeaturesAsync()) === true;
    if (!needed) return null;
    return ageGroup(await AgeRange.requestAgeRangeAsync({ threshold1: MIN_AGE, threshold2: 18 }));
  } catch {
    return null;
  }
}
