// Bundles a unit test with app code, stubbing React Native, Expo and Supabase (not needed for pure logic).
// Run through ./run.sh unit, which puts esbuild on PATH with npx.
import { execSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
const bin = realpathSync(execSync('command -v esbuild').toString().trim());
const { build } = await import(resolve(dirname(bin), '../lib/main.js'));
await build({
  entryPoints: [process.argv[2]], bundle: true, platform: 'node', outfile: process.argv[3], logLevel: 'error',
  plugins: [{ name: 'stub', setup(b) {
    b.onResolve({ filter: /^(\.\/api|\.\/supabase|react|react-native|expo-.*|@supabase\/.*|@react-native-async-storage\/.*)$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
    b.onLoad({ filter: /^react-native$/, namespace: 'stub' }, () => ({ contents: "exports.Platform = { OS: 'web', select: (o) => o.web ?? o.default };", loader: 'js' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'module.exports = new Proxy({}, { get: (_, k) => k === "__esModule" ? false : () => ({}) });', loader: 'js' }));
  } }],
});
