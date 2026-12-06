// The site's service worker (0.1.64, 2026-11-28): keeps the game's pictures and sounds on the player's device, so a second visit opens
// almost at once. The page itself (game.html) always comes fresh from the site when there is a connection. A kept file is shown at once
// and quietly re-checked with the site for next time, so new art reaches players one visit later. Videos and range requests are left alone.
// 0.1.80 (2026-12-06, report from an iPhone X on Safari 16.6: the map black, the menu buttons "?"): a kept file is now read in full before
// it is handed to the page, and any failure (a kept copy Safari can't read, the cache itself, waitUntil called late, which older Safari
// refuses) falls back to the site, so a picture never comes back broken. waitUntil is only called while the event is being dispatched.
// The store is renamed md-assets-2 so the copies kept by the old worker are dropped once.
const KEEP = 'md-assets-2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for(const k of await caches.keys()) if(k !== KEEP) await caches.delete(k);
  await self.clients.claim(); })()));
async function keptCopy(k, r){   // the kept file, read whole (null when there is none, or it can't be read)
  try{ const m = await k.match(r); if(!m || !m.ok) return null;
    const b = await m.blob(); if(!b.size) throw 0;
    return new Response(b, {status:200, statusText:'OK', headers:m.headers});
  }catch(e){ try{ await k.delete(r); }catch(e2){} return null; } }
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if(r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  if(u.pathname.endsWith('.html') || u.pathname.endsWith('/')){   // the page: fresh when online, the kept copy when not
    e.respondWith(fetch(r).then(res => { if(res.ok){ const c = res.clone(); caches.open(KEEP).then(k => k.put(r, c)).catch(() => {}); } return res; }).catch(() => caches.match(r).then(m => m || Response.error())));
    return; }
  if(!u.pathname.includes('/assets/') || /\.(webm|mov)$/.test(u.pathname) || (/\.mp4$/.test(u.pathname) && !/\/(sfx|music|voice)\//.test(u.pathname))) return;   // (sounds are .mp4 too: those are kept)
  const store = caches.open(KEEP).catch(() => null);
  const fresh = store.then(k => fetch(r).then(res => { if(k && res.ok && res.status === 200) k.put(r, res.clone()).catch(() => {}); return res; }));
  e.respondWith(store.then(k => k ? keptCopy(k, r) : null).then(kept => kept || fresh).catch(() => fetch(r)));
  e.waitUntil(fresh.catch(() => {}));
});
