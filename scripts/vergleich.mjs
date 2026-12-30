// Vergleicht Routen im Spielnetz mit direkten OSRM-Routen (Qualitätsprüfung).
import { readFile } from 'node:fs/promises'
const k = JSON.parse(await readFile(new URL('../src/data/karte.json', import.meta.url)))
const paare = `berlin-paris madrid-warschau hamburg-mailand rotterdam-wien paris-rom barcelona-berlin lyon-muenchen antwerpen-budapest
hamburg-zuerich paris-madrid koeln-warschau muenchen-rom london-glasgow lissabon-lyon bukarest-wien athen-belgrad
duisburg-genua nantes-strassburg kopenhagen-hamburg prag-triest vilnius-berlin sofia-muenchen calais-marseille porto-bilbao`.split(/\s+/)
const ort = Object.fromEntries(k.orte.map((o) => [o.id, o]))
function netzKm(von, nach) {
  const d = { [von]: { t: 0, km: 0 } }, offen = new Set([von])
  while (offen.size) {
    const x = [...offen].sort((a, b) => d[a].t - d[b].t)[0]
    offen.delete(x)
    for (const e of k.kanten) {
      const y = e.a === x ? e.b : e.b === x ? e.a : null
      if (!y) continue
      const t = d[x].t + (e.km / 70) * 60 + (e.faehreMin ?? 0)
      if (!d[y] || t < d[y].t) (d[y] = { t, km: d[x].km + e.km + (e.faehreKm ?? 0) }), offen.add(y)
    }
  }
  return d[nach].km
}
for (const p of paare) {
  const [a, b] = p.split('-')
  const r = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${ort[a].pos};${ort[b].pos}?overview=false`,
    { headers: { 'User-Agent': 'speditionssimulator-datenbau/0.1' } })).json()
  const echt = r.routes[0].distance / 1000, netz = netzKm(a, b)
  console.log(`${p.padEnd(22)} Netz ${Math.round(netz)}  direkt ${Math.round(echt)}  ${((netz / echt - 1) * 100).toFixed(1)} %`)
  await new Promise((f) => setTimeout(f, 1200))
}
