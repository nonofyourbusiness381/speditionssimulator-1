import W from '../data/wirtschaft.json'
import { neuesKonto, planeFahrt } from './lenkzeiten'
import { ORTE, findeRoute } from './netz'
import type { Auftrag, Auftragsart, Spielstand } from './typen'
import { wuerfle } from './zufall'

export const MARKT_TAKT = 60 // jede Stunde kommen neue Angebote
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

  const art = (): Auftragsart => {
    const x = w() * 100
    const { express, termin } = W.auftragsarten
    return x < express.anteilProzent ? 'express' : x < express.anteilProzent + termin.anteilProzent ? 'termin' : 'standard'
  }

  // Jede Stunde verschwinden auch einige noch gültige Angebote: Die Konkurrenz greift zu.
  const angebote: Auftrag[] = s.angebote.filter((a) => a.ladenBis > s.minute && w() * 100 >= W.marktAbgangProzent)
  while (angebote.length < W.marktAngebote) {
    const von = w() < 0.35 && nah.length ? aus(nah) : aus(STAEDTE)
    const nach = aus(STAEDTE)
    const route = findeRoute(von, nach)
    if (!route || route.km < 90) continue
    const sorte = art()
    const regel = W.auftragsarten[sorte]
    const ladenAb = Math.ceil((s.minute + 60 + w() * 16 * 60) / 60) * 60
    // Kürzestmögliche regelkonforme Fahrzeit mit ausgeruhtem Fahrer, plus Puffer je nach Auftragsart.
    const frueheste = planeFahrt(neuesKonto(ladenAb), ladenAb, [
      { art: 'arbeit', minuten: W.ladeMinuten },
      { art: 'fahren', minuten: route.minuten },
    ]).ende
    const puffer = regel.pufferStundenMin + w() * (regel.pufferStundenMax - regel.pufferStundenMin)
    const lieferBis = Math.ceil((frueheste + puffer * 60) / 60) * 60
    // Leichte Ladungen bringen weniger als schwere.
    const tonnen = w() < 0.3 ? 2 + Math.floor(w() * 8) : 10 + Math.floor(w() * 15)
    const satz = W.frachtCentJeKmMin + w() * (W.frachtCentJeKmMax - W.frachtCentJeKmMin)
    const faktor = (W.gewichtsfaktorLeer + tonnen * W.gewichtsfaktorJeTonne) * regel.preisfaktor
    const preis = Math.round(((W.frachtGrundpreis + route.km * satz) * faktor) / 500) * 500
    angebote.push({
      id: nummer++,
      art: sorte,
      kunde: aus(KUNDEN),
      von,
      nach,
      tonnen,
      paletten: Math.max(2, Math.min(33, Math.round(tonnen * (1.1 + w() * 0.8)))),
      preis,
      ladenAb,
      ladenBis: ladenAb + regel.ladefensterStunden * 60,
      lieferBis,
      zahlungszielTage: aus(W.zahlungszielTage),
      strafe: Math.round((preis * regel.strafeProzent) / 100),
    })
  }
  return { ...s, angebote, zufall, naechsteNummer: nummer }
}
