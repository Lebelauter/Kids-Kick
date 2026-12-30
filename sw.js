// Helfer im Browser: hält Spiel und Handy-Gamepad bereit, damit sie auch ohne Internet und sofort starten.
// Die neue Fassung holt sich das Spiel selbst (src/main.ts, »neueste«): es lädt die Seite mit cache:'reload', die landet hier im Vorrat, dann lädt es sich neu.
const VORRAT = 'bolzplatz-1', START = new URL('./', self.registration.scope).href, PAD = START + 'pad/';
const BEI = ['app.webmanifest', 'symbol-192.png', 'symbol-512.png', 'symbol-180.png'].map(f => START + f);
const legAb = async (ziel, r) => { if (r.ok && r.type === 'basic' && !r.redirected) await (await caches.open(VORRAT)).put(ziel, r.clone()).catch(() => {}); return r; };
const vorrat = async ziel => (await caches.open(VORRAT)).match(ziel);
const netz = (url, cache, ms) => fetch(url, { cache, ...(ms ? { signal: AbortSignal.timeout(ms) } : {}) });
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => { await legAb(START, await fetch(START)); await Promise.allSettled([PAD, ...BEI].map(async u => legAb(u, await fetch(u)))); })()); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('bolzplatz-') && k !== VORRAT) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), ziel = u.origin + u.pathname.replace(/index\.html$/, ''); if (q.method !== 'GET' || u.origin !== location.origin) return;
  if (ziel === START) e.respondWith((async () => {
    const da = await vorrat(START); if (q.cache === 'default' && da) return da; // schneller Start; ob es etwas Neueres gibt, prüft das Spiel
    try { return await legAb(START, await netz(q.url, q.cache === 'default' ? 'default' : 'reload', da && q.mode === 'navigate' ? 20000 : 0)); } catch (f) { if (da && q.mode === 'navigate') return da; throw f; }
  })());
  else if (ziel === PAD) e.respondWith((async () => { const da = await vorrat(PAD); try { return await legAb(PAD, await netz(q.url, 'no-cache', da ? 4000 : 0)); } catch (f) { if (da) return da; throw f; } })());
  else if (BEI.includes(ziel)) e.respondWith((async () => await vorrat(ziel) ?? legAb(ziel, await fetch(q)))());
});
