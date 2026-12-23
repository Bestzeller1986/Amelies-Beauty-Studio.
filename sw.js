// Liefert die entschlüsselten Dateien vom Gerät. Startseite und Startskript kommen zuerst aus dem Netz, damit Updates ankommen.
const SPEICHER = 'spiel', HUELLE = ['./', 'start.js', 'symbol.png']
self.addEventListener('install', e => e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(HUELLE)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), rest = u.href.split(/[?#]/)[0].slice(self.registration.scope.length)
  if (e.request.method !== 'GET' || !u.href.startsWith(self.registration.scope) || rest === 'liste.json' || rest.startsWith('d/')) return
  const huelle = rest === '' || rest === 'index.html' || HUELLE.includes(rest), ziel = rest === '' || rest === 'index.html' ? './' : rest
  e.respondWith((async () => {
    const c = await caches.open(SPEICHER)
    if (!huelle) return (await c.match(ziel)) || fetch(e.request)
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) await c.put(ziel, r.clone()); return r } catch (f) { const da = await c.match(ziel); if (da) return da; throw f }
  })())
})
