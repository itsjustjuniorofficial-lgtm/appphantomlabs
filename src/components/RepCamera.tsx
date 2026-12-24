import type { Look } from '../lib/pushups';

export type RepCameraProps = {
  onLook: (l: Look) => void;
  onReady: () => void;
  /** The camera can't be used: count nose taps instead. */
  onFail: (why: string) => void;
};

/** Only the website can count with the camera so far. The phone app counts nose taps. */
export const CAN_COUNT_WITH_CAMERA = false;
export async function askForMotion(): Promise<void> {}
export function RepCamera(_: RepCameraProps) {
  return null;
}
