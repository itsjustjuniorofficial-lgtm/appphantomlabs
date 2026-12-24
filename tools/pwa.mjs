// Run after `npx expo export --platform web`: adds what phones need to install
// the website on the Home Screen (name, icon, full screen). iPhones only allow
// notifications for websites that were added there. Safe to run twice.
import { readFileSync, writeFileSync } from 'node:fs';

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
console.log(`Home Screen setup added (base "${base || '/'}")`);
