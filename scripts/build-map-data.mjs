// Baut src/data/karte.json. Einmalig ausführen: npm run kartendaten
// Quellen: OpenStreetMap (ODbL) über Nominatim und OSRM, Natural Earth (gemeinfrei).
// Antworten werden in .cache/ gespeichert, damit die freien Dienste geschont werden.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { ORTE, KANTEN, FAEHREN } from './orte.mjs'

const CACHE = new URL('../.cache/', import.meta.url)
const AGENT = 'speditionssimulator-datenbau/0.1'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

async function holen(name, url) {
  const datei = new URL(name, CACHE)
  try {
    return JSON.parse(await readFile(datei, 'utf8'))
  } catch {}
  for (let versuch = 1; ; versuch++) {
    await pause(1100) // höchstens eine Anfrage pro Sekunde (Nutzungsregeln)
    try {
      const res = await fetch(url, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(30000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()
      await writeFile(datei, JSON.stringify(json))
      return json
    } catch (e) {
      if (versuch >= 3) throw new Error(`${name}: ${e.message}`)
      await pause(5000)
    }
  }
}

const rad = (g) => (g * Math.PI) / 180
function luftlinie([x1, y1], [x2, y2]) {
  const a = Math.sin(rad(y2 - y1) / 2) ** 2 + Math.cos(rad(y1)) * Math.cos(rad(y2)) * Math.sin(rad(x2 - x1) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}
const rund = (n, stellen) => Math.round(n * 10 ** stellen) / 10 ** stellen

// Geometrie ausdünnen (Douglas-Peucker), damit die Datei klein bleibt.
function ausduennen(p, tol) {
  if (p.length < 3) return p
  const [ax, ay] = p[0], [bx, by] = p[p.length - 1]
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy
  let max = 0, idx = 0
  for (let i = 1; i < p.length - 1; i++) {
    const t = l2 ? Math.max(0, Math.min(1, ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / l2)) : 0
    const d = Math.hypot(p[i][0] - ax - t * dx, p[i][1] - ay - t * dy)
    if (d > max) (max = d), (idx = i)
  }
  if (max <= tol) return [p[0], p[p.length - 1]]
  return [...ausduennen(p.slice(0, idx + 1), tol).slice(0, -1), ...ausduennen(p.slice(idx), tol)]
}

function imRing([x, y], ring) {
  let drin = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) drin = !drin
  }
  return drin
}

await mkdir(CACHE, { recursive: true })

// 1) Länderumrisse
const ne = await holen('natural-earth-50m.json',
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson')
const AUSSCHNITT = { west: -13, ost: 45, sued: 33, nord: 71 }
const laender = []
for (const f of ne.features) {
  const code = f.properties.ISO_A2_EH
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  for (const poly of polys) {
    const ring = poly[0]
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1])
    if (Math.max(...xs) < AUSSCHNITT.west || Math.min(...xs) > AUSSCHNITT.ost) continue
    if (Math.max(...ys) < AUSSCHNITT.sued || Math.min(...ys) > AUSSCHNITT.nord) continue
    laender.push({ code, ring: ring.map(([x, y]) => [rund(x, 2), rund(y, 2)]) })
  }
}
const landVon = (p) => laender.find((l) => imRing(p, l.ring))?.code

// 2) Orte
const orte = []
for (const o of ORTE) {
  const q = new URLSearchParams({ q: o.suche, countrycodes: o.land.toLowerCase(), format: 'json', limit: '1' })
  const [treffer] = await holen(`ort-${o.id}.json`, `https://nominatim.openstreetmap.org/search?${q}`)
  if (!treffer) throw new Error(`Ort nicht gefunden: ${o.name}`)
  orte.push({ id: o.id, name: o.name, land: o.land, art: o.art, pos: [rund(+treffer.lon, 4), rund(+treffer.lat, 4)] })
}
const ort = Object.fromEntries(orte.map((o) => [o.id, o]))
console.log(`${orte.length} Orte`)

// 3) Verbindungen
const kanten = []
const auffaellig = []
for (const [a, b] of KANTEN) {
  if (!ort[a] || !ort[b]) throw new Error(`Unbekannter Ort in ${a}-${b}`)
  const weg = async (name, von, nach) => {
    const antwort = await holen(name,
      `https://router.project-osrm.org/route/v1/driving/${von.join(',')};${nach.join(',')}?overview=full&geometries=geojson&steps=true`)
    if (antwort.code !== 'Ok') throw new Error(`Keine Route ${name}: ${antwort.code}`)
    return antwort.routes[0]
  }
  const faehre = FAEHREN[`${a}-${b}`]
  let abschnitte, faehreM = 0, faehreSek = 0
  if (faehre) {
    // Straße bis zum Hafen, Überfahrt, Straße ab dem Hafen
    abschnitte = [
      await weg(`weg-${a}-${b}-1.json`, ort[a].pos, faehre.hafenA),
      await weg(`weg-${a}-${b}-2.json`, faehre.hafenB, ort[b].pos),
    ]
    faehreM = faehre.km * 1000
    faehreSek = faehre.min * 60
  } else {
    abschnitte = [await weg(`weg-${a}-${b}.json`, ort[a].pos, ort[b].pos)]
    for (const s of abschnitte[0].legs.flatMap((l) => l.steps))
      if (s.mode === 'ferry') (faehreM += s.distance), (faehreSek += s.duration)
  }
  const punkte = abschnitte.flatMap((r) => r.geometry.coordinates)
  const km = abschnitte.reduce((s, r) => s + r.distance, 0) / 1000 + (faehre ? faehre.km : 0)
  // Kilometer je Land (Grundlage für die Maut in Phase 4)
  const jeLand = {}
  // Die Überfahrt selbst zählt nicht als Straßenkilometer.
  const linien = abschnitte.map((r) => ausduennen(r.geometry.coordinates, 0.01))
  for (const [p, q] of linien.flatMap((l) => l.slice(1).map((q, i) => [l[i], q]))) {
    const km = luftlinie(p, q)
    const n = Math.max(1, Math.ceil(km / 5))
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const code = landVon([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
      if (code) jeLand[code] = (jeLand[code] ?? 0) + km / n
    }
  }
  const strasseKm = km - faehreM / 1000
  const summe = Object.values(jeLand).reduce((s, v) => s + v, 0) || 1
  for (const c of Object.keys(jeLand)) {
    jeLand[c] = Math.round((jeLand[c] / summe) * strasseKm)
    if (!jeLand[c]) delete jeLand[c]
  }
  const faktor = km / luftlinie(ort[a].pos, ort[b].pos)
  if (faktor > 1.6 || faehreM > 0)
    auffaellig.push(`${a}-${b}: ${Math.round(km)} km, Faktor ${faktor.toFixed(2)}, Fähre ${Math.round(faehreM / 1000)} km`)
  kanten.push({
    a, b,
    km: Math.round(strasseKm),
    ...(faehreM > 500 ? { faehreKm: Math.round(faehreM / 1000), faehreMin: Math.round(faehreSek / 60) } : {}),
    laender: jeLand,
    linie: ausduennen(punkte, 0.015).map(([x, y]) => [rund(x, 3), rund(y, 3)]),
  })
}
console.log(`${kanten.length} Verbindungen`)
console.log('Auffällig:\n' + auffaellig.join('\n'))

await writeFile(new URL('../src/data/karte.json', import.meta.url), JSON.stringify({
  quellen: [
    { name: 'OpenStreetMap-Mitwirkende (ODbL): Orte über Nominatim, Strecken über OSRM', url: 'https://www.openstreetmap.org/copyright' },
    { name: 'Natural Earth (gemeinfrei): Ländergrenzen und Küsten', url: 'https://www.naturalearthdata.com' },
  ],
  faehrQuellen: Object.values(FAEHREN).map((f) => f.quelle),
  stand: new Date().toISOString().slice(0, 10),
  orte, kanten,
  laender,
}))
