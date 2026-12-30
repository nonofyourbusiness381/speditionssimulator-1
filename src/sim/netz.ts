import karte from '../data/karte.json'
import werte from '../data/spielwerte.json'
import type { Etappe, Kante, Ort, Punkt, Route } from './typen'

export const ORTE = karte.orte as unknown as Ort[]
export const KANTEN = karte.kanten as unknown as Kante[]
const ORT_NACH_ID = new Map(ORTE.map((o) => [o.id, o]))

export function ort(id: string): Ort {
  const o = ORT_NACH_ID.get(id)
  if (!o) throw new Error(`Unbekannter Ort: ${id}`)
  return o
}
export const gibtOrt = (id: string) => ORT_NACH_ID.has(id)

export function kantenMinuten(k: Kante): number {
  return Math.round((k.km / werte.lkwDurchschnittKmh.wert) * 60) + (k.faehreMin ?? 0)
}

const NACHBARN = new Map<string, { zu: string; kante: number; vorwaerts: boolean }[]>(ORTE.map((o) => [o.id, []]))
KANTEN.forEach((k, i) => {
  NACHBARN.get(k.a)!.push({ zu: k.b, kante: i, vorwaerts: true })
  NACHBARN.get(k.b)!.push({ zu: k.a, kante: i, vorwaerts: false })
})

const gemerkt = new Map<string, Route | null>()

/** Schnellste Route. null, wenn Start = Ziel oder unerreichbar. */
export function findeRoute(von: string, nach: string): Route | null {
  const schluessel = `${von}>${nach}`
  if (!gemerkt.has(schluessel)) gemerkt.set(schluessel, berechne(von, nach))
  return gemerkt.get(schluessel)!
}

function berechne(von: string, nach: string): Route | null {
  ort(von)
  ort(nach)
  if (von === nach) return null
  const dauer = new Map<string, number>([[von, 0]])
  const vorher = new Map<string, { ort: string; etappe: Etappe }>()
  const offen = new Set<string>([von])
  while (offen.size) {
    let jetzt = ''
    for (const id of offen) if (!jetzt || dauer.get(id)! < dauer.get(jetzt)!) jetzt = id
    offen.delete(jetzt)
    if (jetzt === nach) break
    for (const n of NACHBARN.get(jetzt)!) {
      const minuten = kantenMinuten(KANTEN[n.kante])
      const d = dauer.get(jetzt)! + minuten
      if (d < (dauer.get(n.zu) ?? Infinity)) {
        dauer.set(n.zu, d)
        vorher.set(n.zu, { ort: jetzt, etappe: { kante: n.kante, vorwaerts: n.vorwaerts, minuten } })
        offen.add(n.zu)
      }
    }
  }
  if (!vorher.has(nach)) return null
  const etappen: Etappe[] = []
  for (let id = nach; id !== von; id = vorher.get(id)!.ort) etappen.unshift(vorher.get(id)!.etappe)
  return {
    von,
    nach,
    etappen,
    km: etappen.reduce((s, e) => s + KANTEN[e.kante].km, 0),
    faehreKm: etappen.reduce((s, e) => s + (KANTEN[e.kante].faehreKm ?? 0), 0),
    minuten: dauer.get(nach)!,
  }
}

export function etappenLinie(e: Etappe): Punkt[] {
  const l = KANTEN[e.kante].linie
  return e.vorwaerts ? l : [...l].reverse()
}

/** Punkt bei Anteil t (0..1) entlang einer Linie. */
export function punktAuf(linie: Punkt[], t: number): Punkt {
  const laengen = linie.slice(1).map((p, i) => Math.hypot((p[0] - linie[i][0]) * 0.65, p[1] - linie[i][1]))
  let rest = Math.max(0, Math.min(1, t)) * laengen.reduce((a, b) => a + b, 0)
  for (let i = 0; i < laengen.length; i++) {
    if (rest <= laengen[i] && laengen[i] > 0) {
      const f = rest / laengen[i]
      return [linie[i][0] + (linie[i + 1][0] - linie[i][0]) * f, linie[i][1] + (linie[i + 1][1] - linie[i][1]) * f]
    }
    rest -= laengen[i]
  }
  return linie[linie.length - 1]
}
