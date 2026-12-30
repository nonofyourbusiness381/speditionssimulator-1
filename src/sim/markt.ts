import W from '../data/wirtschaft.json'
import { ORTE, findeRoute, ort } from './netz'
import type { Auftrag, Spielstand } from './typen'
import { wuerfle } from './zufall'

export const MARKT_TAKT = 240 // alle 4 Stunden neue Angebote
const ANZAHL = 8
// Phase 2: nur innerdeutsche Aufträge, weil bisher nur deutsche Kosten hinterlegt sind.
const STAEDTE = ORTE.filter((o) => o.land === 'DE').map((o) => o.id)
const KUNDEN = [
  'Nordwerk Baustoffe', 'Ellermann Papier', 'Kranich Getränke', 'Vogt & Söhne Metall', 'Sonnenfeld Lebensmittel',
  'Bergmann Verpackungen', 'Lindenhof Möbel', 'Quadrant Elektro', 'Mosaik Fliesen', 'Hellweg Kunststoff',
  'Rotdorn Maschinenbau', 'Seebrise Textil', 'Tannenberg Holz', 'Ovalis Kosmetik', 'Falkner Autoteile',
]

/** Entfernt abgelaufene Angebote und füllt den Markt auf. */
export function fuelleMarkt(s: Spielstand): Spielstand {
  let zufall = s.zufall
  let nummer = s.naechsteNummer
  const w = () => {
    const [x, z] = wuerfle(zufall)
    zufall = z
    return x
  }
  const aus = <T>(liste: readonly T[]) => liste[Math.floor(w() * liste.length)]
  const standort = s.lkw.fahrt?.nach ?? s.lkw.ort
  const nah = STAEDTE.filter((id) => id === standort || (findeRoute(standort, id)?.km ?? Infinity) <= 200)

  // Jedes Mal verschwinden auch einige noch gültige Angebote: Die Konkurrenz greift zu.
  const angebote: Auftrag[] = s.angebote.filter((a) => a.ladenBis > s.minute && w() > 0.25)
  while (angebote.length < ANZAHL) {
    const von = w() < 0.5 && nah.length ? aus(nah) : aus(STAEDTE)
    const nach = aus(STAEDTE)
    const route = findeRoute(von, nach)
    if (!route || route.km < 90) continue
    const ladenAb = Math.ceil((s.minute + 120 + w() * 28 * 60) / 60) * 60
    const ladenBis = ladenAb + 8 * 60
    const tage = Math.ceil(route.minuten / 540)
    const lieferBis = Math.ceil((ladenAb + route.minuten + (tage - 1) * 660 + tage * 45 + 300 + w() * 16 * 60) / 60) * 60
    const satz = W.frachtCentJeKmMin + w() * (W.frachtCentJeKmMax - W.frachtCentJeKmMin)
    const preis = Math.round((W.frachtGrundpreis + route.km * satz) / 500) * 500
    const tonnen = 8 + Math.floor(w() * 17)
    angebote.push({
      id: nummer++,
      kunde: aus(KUNDEN),
      von: ort(von).id,
      nach,
      tonnen,
      paletten: Math.min(33, 12 + Math.floor(w() * 22)),
      preis,
      ladenAb,
      ladenBis,
      lieferBis,
      zahlungszielTage: aus(W.zahlungszielTage),
      strafe: Math.round((preis * W.vertragsstrafeProzent) / 100),
    })
  }
  return { ...s, angebote, zufall, naechsteNummer: nummer }
}
