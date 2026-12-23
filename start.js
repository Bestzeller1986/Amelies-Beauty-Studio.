// Lädt das verschlüsselte Spiel, entschlüsselt es auf dem Gerät und legt es für das Spielen ohne Internet ab.
const $ = s => document.querySelector(s), text = $('#text'), form = $('form'), balken = $('#balken'), SPEICHER = 'spiel'
const sag = t => { text.textContent = t }
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const auf = async (key, buf) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12))
const merke = c => { try { localStorage.setItem('code', c) } catch { /* privates Fenster */ } }
const gemerkt = () => { try { return localStorage.getItem('code') || '' } catch { return '' } }

async function holeListe(cache) {
  try {
    const r = await fetch('liste.json', { cache: 'no-store' }); if (!r.ok) throw new Error(String(r.status))
    await cache.put('liste.json', r.clone()); return await r.json()
  } catch (e) { const alt = await cache.match('liste.json'); if (alt) return alt.json(); throw e }
}
async function schluessel(code, liste) {
  const roh = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(liste.salz), iterations: liste.runden }, roh, { name: 'AES-GCM', length: 256 }, false, ['decrypt'])
}
async function bereit() {
  await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready
  if (!navigator.serviceWorker.controller) await new Promise(ok => { navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }); setTimeout(ok, 4000) })
  if (navigator.serviceWorker.controller) { sessionStorage.removeItem('neu'); return true }
  if (!sessionStorage.getItem('neu')) { sessionStorage.setItem('neu', '1'); location.reload(); return false }
  throw new Error('Service Worker')
}
const frage = t => { sag(t); balken.hidden = true; form.hidden = false }

async function starte(code) {
  form.hidden = true; balken.hidden = false; sag('Der Salon wird vorbereitet …')
  try {
    if (!await bereit()) return
    const cache = await caches.open(SPEICHER), liste = await holeListe(cache), key = await schluessel(code, liste)
    let inhalt
    try { inhalt = JSON.parse(new TextDecoder().decode(await auf(key, b64(liste.inhalt).buffer))) } catch { frage('Dieser Code passt nicht. Schau noch einmal in den Link.'); return }
    merke(code)
    let fertig = 0; const offen = [...inhalt.dateien]
    const lade = async () => {
      for (let d; (d = offen.shift());) {
        const da = await cache.match(d.pfad)
        if (da?.headers.get('x-stand') !== d.stand) {
          const r = await fetch('d/' + d.datei); if (!r.ok) throw new Error(d.datei + ' ' + r.status)
          await cache.put(d.pfad, new Response(await auf(key, await r.arrayBuffer()), { headers: { 'content-type': d.typ, 'x-stand': d.stand } }))
        }
        balken.firstElementChild.style.width = (++fertig / inhalt.dateien.length * 100) + '%'
      }
    }
    await Promise.all([lade(), lade(), lade(), lade()])
    const soll = new Set([...inhalt.dateien.map(d => d.pfad), 'liste.json', './', 'start.js', 'symbol.png'].map(p => new URL(p, location.origin + location.pathname).href))
    for (const k of await cache.keys()) if (!soll.has(k.url)) await cache.delete(k)
    document.title = inhalt.titel; $('meta[name="apple-mobile-web-app-title"]').content = inhalt.titel
    for (const href of inhalt.css) await new Promise((ok, nein) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = ok; l.onerror = nein; document.head.append(l) })
    for (const p of inhalt.js) await import(new URL(p, document.baseURI).href)
    $('#start').remove()
  } catch (e) { console.error(e); balken.hidden = true; sag('Das Laden hat nicht geklappt. Prüfe das Internet und öffne den Salon noch einmal.') }
}
form.addEventListener('submit', e => { e.preventDefault(); const c = $('input').value.trim().toLowerCase(); if (c) { history.replaceState(null, '', '#' + c); starte(c) } })
const code = decodeURIComponent(location.hash.slice(1)) || gemerkt()
if (code) { if (!location.hash) history.replaceState(null, '', '#' + code); starte(code) } else frage('Gib den Zugangscode aus deinem Link ein.')
