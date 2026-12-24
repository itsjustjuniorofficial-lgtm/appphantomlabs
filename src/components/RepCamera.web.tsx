import type * as Vision from '@mediapipe/tasks-vision';
import { useEffect, useRef } from 'react';
import type { RepCameraProps } from './RepCamera';

/**
 * The front camera, looking up from the floor. A small face finder runs in the
 * browser and reports how big the face is. Frames are looked at and thrown
 * away: nothing is recorded, saved or sent, and it can't tell who anyone is.
 */
export const CAN_COUNT_WITH_CAMERA = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

type AskMotion = { requestPermission?: () => Promise<string> };

/** iPhones ask before a site can feel how the phone is lying. Has to come from a tap. */
export async function askForMotion(): Promise<void> {
  const ask = (globalThis.DeviceOrientationEvent as unknown as AskMotion | undefined)?.requestPermission;
  if (ask) await ask().catch(() => {});
}

/** Files that tools/pwa.mjs and public/ put next to the site. */
function visionFolder(): string {
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  return new URL('vision/', link ? link.href : `${location.origin}/`).href;
}

/** The browser's own import(): the app's bundler can't pack this library, so it's loaded from the site when needed. */
const load = (url: string) => (new Function('url', 'return import(url)') as (u: string) => Promise<typeof Vision>)(url);

function why(e: unknown): string {
  const name = e instanceof Error ? e.name : '';
  if (name === 'NotAllowedError') return 'The camera is off for this site.';
  if (name === 'NotFoundError') return 'I can’t find a camera.';
  return 'The camera counter didn’t start.';
}

export function RepCamera({ onLook, onReady, onFail }: RepCameraProps) {
  const video = useRef<HTMLVideoElement>(null);
  const calls = useRef({ onLook, onReady, onFail });
  useEffect(() => {
    calls.current = { onLook, onReady, onFail };
  });

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stream: MediaStream | undefined;
    let finder: Vision.FaceDetector | undefined;
    let awake: WakeLockSentinel | undefined;
    // Flat on the floor, screen up. Unknown (a laptop, or not allowed) counts as flat.
    let flat = true;
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      flat = Math.abs(e.beta) < 25 && Math.abs(e.gamma) < 25;
    };
    window.addEventListener('deviceorientation', tilt);

    const stop = () => {
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      finder?.close();
      finder = undefined;
      awake?.release().catch(() => {});
    };

    (async () => {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
      if (!alive || !video.current) return stop();
      video.current.srcObject = stream;
      await video.current.play();
      const at = visionFolder();
      const { FaceDetector } = await load(`${at}vision_bundle.mjs`);
      const made = await FaceDetector.createFromOptions(
        { wasmLoaderPath: `${at}vision_wasm_internal.js`, wasmBinaryPath: `${at}vision_wasm_internal.wasm` },
        { baseOptions: { modelAssetPath: `${at}face.tflite`, delegate: 'CPU' }, runningMode: 'VIDEO', minDetectionConfidence: 0.5 }
      );
      finder = made;
      if (!alive) return stop();
      navigator.wakeLock?.request('screen').then((w) => (awake = w), () => {});
      calls.current.onReady();

      const look = () => {
        const v = video.current;
        if (!alive || !v || !finder) return;
        const t = performance.now();
        if (v.videoWidth) {
          const widths = finder.detectForVideo(v, t).detections.map((d) => d.boundingBox?.width ?? 0);
          const size = widths.length ? Math.max(...widths) / Math.min(v.videoWidth, v.videoHeight) : null;
          calls.current.onLook({ size, flat, t });
        }
        timer = setTimeout(look, Math.max(15, 70 - (performance.now() - t)));
      };
      look();
    })().catch((e) => {
      stop();
      if (alive) calls.current.onFail(why(e));
    });

    return () => {
      alive = false;
      window.removeEventListener('deviceorientation', tilt);
      stop();
    };
  }, []);

  return <video ref={video} muted playsInline aria-label="Camera" style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />;
}
