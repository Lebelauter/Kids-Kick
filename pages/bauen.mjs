// node pages/bauen.mjs – baut die eigene Seite für GitHub Pages nach seite/ (Spiel, App-Beschreibung, Symbole)
import { execSync } from 'node:child_process'; import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'; import { createRequire } from 'node:module';
execSync('npx vite build', { stdio: 'inherit' }); rmSync('seite', { recursive: true, force: true }); mkdirSync('seite');
let h = readFileSync('dist/index.html', 'utf8'); const n = h.length;
h = h.replace(/<meta name="claude:search"[^>]*>/, () => '<meta name="robots" content="noindex"><meta name="description" content="Gemaltes Straßenfußballspiel: vier gegen vier, allein oder zu zweit."><meta name="theme-color" content="#3f7040"><link rel="manifest" href="app.webmanifest"><link rel="icon" href="symbol-192.png"><link rel="apple-touch-icon" href="symbol-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Bolzplatz">');
if (h.length === n || !h.includes('app.webmanifest')) throw Error('Kopfzeilen nicht eingesetzt'); writeFileSync('seite/index.html', h); writeFileSync('seite/.nojekyll', '');
execSync('npx vite build -c vite.pad.ts', { stdio: 'inherit' }); // das Handy-Gamepad: seite/pad/
// display browser: das Symbol auf dem Startbildschirm öffnet den Browser mit Adresszeile; Vollbild macht das Spiel selbst
writeFileSync('seite/app.webmanifest', JSON.stringify({ id: './', name: 'Bolzplatz-Kick', short_name: 'Bolzplatz', lang: 'de', start_url: './', scope: './', display: 'browser', orientation: 'any', background_color: '#3f7040', theme_color: '#3f7040', icons: [192, 512].flatMap(s => ['any', 'maskable'].map(purpose => ({ src: `symbol-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose }))) }, null, 1));
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), svg = readFileSync('pages/symbol.svg', 'utf8');
for (const s of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: s, height: s } }); await p.setContent(`<body style="margin:0">${svg}`); await p.screenshot({ path: `seite/symbol-${s}.png` }); } await b.close();
