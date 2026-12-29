/**
 * When night falls, worked out on the phone. The time zone names a city, the
 * city gives a rough place on the map, and the date does the rest. No location
 * permission, nothing sent anywhere. Good to within about half an hour for most people.
 */

// prettier-ignore
const PLACES: Record<string, [number, number]> = {
  'America/New_York': [41, -74], 'America/Detroit': [42, -83], 'America/Toronto': [44, -79], 'America/Chicago': [41, -90], 'America/Winnipeg': [50, -97],
  'America/Denver': [40, -105], 'America/Boise': [43, -116], 'America/Phoenix': [33, -112], 'America/Edmonton': [53, -114], 'America/Los_Angeles': [36, -119],
  'America/Vancouver': [49, -123], 'America/Anchorage': [61, -150], 'Pacific/Honolulu': [21, -158], 'America/Halifax': [45, -64], 'America/St_Johns': [48, -53],
  'America/Puerto_Rico': [18, -66], 'America/Mexico_City': [19, -99], 'America/Tijuana': [32, -117], 'America/Bogota': [5, -74], 'America/Lima': [-12, -77],
  'America/Caracas': [10, -67], 'America/Santiago': [-33, -71], 'America/Sao_Paulo': [-23, -47], 'America/Argentina/Buenos_Aires': [-35, -58], 'America/Buenos_Aires': [-35, -58],
  'America/Jamaica': [18, -77], 'America/Havana': [23, -82], 'America/Santo_Domingo': [18, -70], 'America/Guatemala': [15, -90], 'America/Panama': [9, -80],
  'Europe/London': [52, 0], 'Europe/Dublin': [53, -6], 'Europe/Lisbon': [39, -9], 'Europe/Madrid': [40, -4], 'Europe/Paris': [48, 2], 'Europe/Brussels': [51, 4],
  'Europe/Amsterdam': [52, 5], 'Europe/Berlin': [51, 11], 'Europe/Zurich': [47, 8], 'Europe/Rome': [42, 12], 'Europe/Vienna': [48, 15], 'Europe/Prague': [50, 15],
  'Europe/Warsaw': [52, 20], 'Europe/Budapest': [47, 19], 'Europe/Athens': [38, 24], 'Europe/Bucharest': [45, 26], 'Europe/Kiev': [49, 31], 'Europe/Kyiv': [49, 31],
  'Europe/Stockholm': [59, 17], 'Europe/Oslo': [60, 10], 'Europe/Copenhagen': [56, 11], 'Europe/Helsinki': [61, 25], 'Europe/Istanbul': [40, 31], 'Europe/Moscow': [56, 38],
  'Africa/Cairo': [30, 31], 'Africa/Lagos': [7, 5], 'Africa/Accra': [6, 0], 'Africa/Nairobi': [-1, 37], 'Africa/Johannesburg': [-28, 28], 'Africa/Casablanca': [33, -7], 'Africa/Algiers': [36, 3],
  'Asia/Dubai': [25, 55], 'Asia/Riyadh': [24, 45], 'Asia/Jerusalem': [32, 35], 'Asia/Beirut': [34, 36], 'Asia/Baghdad': [33, 44], 'Asia/Tehran': [35, 52], 'Asia/Karachi': [28, 68],
  'Asia/Kolkata': [22, 78], 'Asia/Calcutta': [22, 78], 'Asia/Dhaka': [24, 90], 'Asia/Kathmandu': [28, 85], 'Asia/Colombo': [7, 80], 'Asia/Bangkok': [14, 101], 'Asia/Ho_Chi_Minh': [13, 107],
  'Asia/Jakarta': [-6, 107], 'Asia/Singapore': [1, 104], 'Asia/Kuala_Lumpur': [3, 102], 'Asia/Manila': [14, 121], 'Asia/Hong_Kong': [22, 114], 'Asia/Shanghai': [32, 116],
  'Asia/Taipei': [25, 121], 'Asia/Seoul': [37, 127], 'Asia/Tokyo': [36, 139], 'Australia/Perth': [-32, 116], 'Australia/Adelaide': [-35, 139], 'Australia/Brisbane': [-27, 153],
  'Australia/Sydney': [-34, 151], 'Australia/Melbourne': [-38, 145], 'Pacific/Auckland': [-39, 176],
};
const BY_REGION: Record<string, number> = { America: 38, Europe: 48, Africa: 5, Asia: 28, Australia: -32, Pacific: -15, Indian: -10 };

/** Rough latitude and longitude for a time zone. */
export function placeOf(zone: string, winterOffsetMin: number): [number, number] {
  return PLACES[zone] ?? [BY_REGION[zone.split('/')[0]] ?? 35, winterOffsetMin / 4];
}

export type Sun = { rise: number; set: number };

/** Sunrise and sunset in minutes after local midnight. `offsetMin` is minutes ahead of UTC on that day. */
export function sunTimes(date: Date, [lat, lon]: [number, number], offsetMin: number): Sun {
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const n = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start) / 86400000;
  const b = (2 * Math.PI * (n - 81)) / 364;
  const wobble = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const tilt = 0.409 * Math.sin(b);
  const phi = (lat * Math.PI) / 180;
  const cos = (Math.sin(-0.0145) - Math.sin(phi) * Math.sin(tilt)) / (Math.cos(phi) * Math.cos(tilt));
  // Far north and south the sun can stay up or down all day. Keep a normal evening there.
  if (cos >= 1) return { rise: 9 * 60, set: 16 * 60 };
  if (cos <= -1) return { rise: 4 * 60, set: 21 * 60 + 30 };
  const half = (Math.acos(cos) * 180 * 4) / Math.PI;
  const noon = 720 - 4 * lon - wobble + offsetMin;
  return { rise: Math.max(0, Math.round(noon - half)), set: Math.min(23 * 60, Math.round(noon + half)) };
}

export type Look = 'day' | 'night';

/** Night starts at sunset. Morning starts at 5, or at sunrise if that's earlier: the Routine is a daytime thing. */
export function lookAt(now: Date, sun: Sun): Look {
  const m = now.getHours() * 60 + now.getMinutes();
  return m >= sun.set || m < Math.min(sun.rise, 300) ? 'night' : 'day';
}

/** Tonight's sun for the phone it runs on. */
export function sunHere(now: Date): Sun {
  let zone = '';
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    // Very old phones: the clock's offset is enough.
  }
  const year = now.getFullYear();
  const winter = Math.min(-new Date(year, 0, 1).getTimezoneOffset(), -new Date(year, 6, 1).getTimezoneOffset());
  return sunTimes(now, placeOf(zone, winter), -now.getTimezoneOffset());
}
