// Run after `npx expo export --platform web`: adds what phones need to install
// the website on the Home Screen (name, icon, full screen). iPhones only allow
// notifications for websites that were added there. Also adds the push-up
// counter's files. Safe to run twice.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../dist/index.html', import.meta.url);
const base = (process.env.EXPO_BASE_URL || '').replace(/\/+$/, '');
let html = readFileSync(file, 'utf8');
if (!html.includes('manifest.webmanifest')) {
  // "cover" lets the app fill the screen; the app keeps clear of the home bar itself.
  html = html.replace(/(<meta name="viewport" content="[^"]*)"/, '$1, viewport-fit=cover"').replace(
    '</head>',
    `<meta name="theme-color" content="#0A1024">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="apple-mobile-web-app-title" content="Phantom Labs">
<link rel="manifest" href="${base}/manifest.webmanifest">
<link rel="apple-touch-icon" href="${base}/apple-touch-icon.png">
<style>html, body { background-color: #0A1024; }</style>
</head>`
  );
  writeFileSync(file, html);
}
if (!html.includes('viewport-fit=cover') || !html.includes('manifest.webmanifest')) throw new Error('dist/index.html looks different than expected');
// The face finder that counts push-ups (src/components/RepCamera.web.tsx) runs in
// the browser. Its files come from this site, so no other company is involved.
const vision = new URL('../dist/vision/', import.meta.url);
mkdirSync(vision, { recursive: true });
for (const f of ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm']) {
  copyFileSync(new URL(`../node_modules/@mediapipe/tasks-vision/${f}`, import.meta.url), new URL(f.replace('wasm/', ''), vision));
}
// From version 1.0 on, this library reports how it's used to Google. The app says
// nothing is sent anywhere, so stay on the pinned version and stop if that changes.
if (/odml\.|\/v1\/log/.test(readFileSync(new URL('vision_bundle.mjs', vision), 'utf8'))) throw new Error('This @mediapipe/tasks-vision version sends usage data to Google. Use 0.10.21.');
console.log(`Home Screen setup added (base "${base || '/'}")`);
