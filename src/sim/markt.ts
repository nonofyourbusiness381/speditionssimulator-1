import W from '../data/wirtschaft.json'
import { istRuhetag } from './kalender'
import { neuesKonto, planeFahrt } from './lenkzeiten'
import { ORTE, findeRoute } from './netz'
import { ladeMinuten, plane } from './tour'
import type { Auftrag, Auftragsart, Bedarf, Frachtgut, Spielstand } from './typen'
import { wuerfle } from './zufall'

export const MARKT_TAKT = 60 // jede Stunde kommen neue Angebote
// Phase 2: nur innerdeutsche Aufträge, weil bisher nur deutsche Kosten hinterlegt sind.
const STAEDTE = ORTE.filter((o) => o.land === 'DE').map((o) => o.id)
const KUNDEN = [
  'Nordwerk Baustoffe', 'Ellermann Papier', 'Kranich Getränke', 'Vogt & Söhne Metall', 'Sonnenfeld Lebensmittel',
  'Bergmann Verpackungen', 'Lindenhof Möbel', 'Quadrant Elektro', 'Mosaik Fliesen', 'Hellweg Kunststoff',
  'Rotdorn Maschinenbau', 'Seebrise Textil', 'Tannenberg Holz', 'Ovalis Kosmetik', 'Falkner Autoteile',
]

/** Liegt `ort` höchstens `km` Straßenkilometer von `um` entfernt? */
export const imUmkreis = (um: string, ort: string, km: number) => um === ort || (findeRoute(um, ort)?.km ?? Infinity) <= km

let nachbarn: Map<string, string[]> | null = null
const nachbarStaedte = () =>
  (nachbarn ??= new Map(STAEDTE.map((s) => [s, STAEDTE.filter((t) => imUmkreis(s, t, W.marktUmkreisKm))])))

const GUETER = Object.entries(W.frachtgut) as [Frachtgut, { anteil: number; preisfaktor: number; braucht?: string }][]
const GUT_SUMME = GUETER.reduce((s, [, g]) => s + g.anteil, 0)

/**
 * Entfernt abgelaufene Angebote und füllt den Markt auf: Rund um jede Stadt gibt es mindestens
 * `marktMindestens` Angebote, die ein normaler Planenzug mit einem Fahrer fahren kann.
 */
export function fuelleMarkt(s: Spielstand, mitAbgang = true): Spielstand {
  let zufall = s.zufall
  let nummer = s.naechsteNummer
  const w = () => {
    const [x, z] = wuerfle(zufall)
    zufall = z
    return x
  }
  const aus = <T>(liste: readonly T[]) => liste[Math.floor(w() * liste.length)]

  const art = (): Auftragsart => {
    const x = w() * 100
    const { express, termin } = W.auftragsarten
    return x < express.anteilProzent ? 'express' : x < express.anteilProzent + termin.anteilProzent ? 'termin' : 'standard'
  }
  const gut = () => {
    let x = w() * GUT_SUMME
    return GUETER.find(([, g]) => (x -= g.anteil) < 0) ?? GUETER[0]
  }

  // Jede Stunde verschwinden auch einige noch gültige Angebote: Die Konkurrenz greift zu.
  const angebote: Auftrag[] = s.angebote.filter((a) => a.ladenBis > s.minute && (!mitAbgang || w() * 100 >= W.marktAbgangProzent))

  const um = nachbarStaedte()
  const anzahl = new Map<string, number>(STAEDTE.map((id) => [id, 0]))
  const zaehle = (a: Auftrag) => {
    if (!a.braucht) for (const id of um.get(a.von) ?? []) anzahl.set(id, anzahl.get(id)! + 1)
  }
  angebote.forEach(zaehle)

  /** Legt ein Angebot ab `von` an; false, wenn das gewürfelte Ziel zu nah liegt. */
  const biete = (von: string, abholung: () => number) => {
    const nach = aus(STAEDTE)
    const route = findeRoute(von, nach)
    if (!route || route.km < 90) return false
    const sorte = art()
    const regel = W.auftragsarten[sorte]
    const [ware, g] = gut()
    const doppel = sorte === 'express' && route.km >= W.doppelAbKm
    const braucht = (g.braucht ?? (doppel ? 'doppel' : null)) as Bedarf | null
    // Leichte Teilladungen neben vollen Ladungen.
    const teil = w() * 100 < W.teilladungProzent
    const paletten = teil ? 3 + Math.floor(w() * 14) : 22 + Math.floor(w() * 12)
    const tonnen = Math.max(1, Math.min(W.maxTonnen, Math.round(paletten * (0.3 + w() * 0.45))))
    let ladenAb = Math.ceil(abholung() / 60) * 60
    while (istRuhetag(ladenAb)) ladenAb += 1440 // sonntags wird nicht verladen
    const laden = ladeMinuten({ paletten } as Auftrag)
    // Kürzestmögliche regelkonforme Fahrzeit mit ausgeruhtem Fahrer, plus Puffer je nach Auftragsart.
    // Zu zweit wird ohne Pausen durchgefahren.
    const frueheste = doppel
      ? ladenAb + laden + route.minuten
      : planeFahrt(neuesKonto(ladenAb), ladenAb, [
          { art: 'arbeit', minuten: laden },
          { art: 'fahren', minuten: route.minuten },
        ]).ende
    const puffer = regel.pufferStundenMin + w() * (regel.pufferStundenMax - regel.pufferStundenMin)
    const lieferBis = Math.ceil((frueheste + puffer * 60) / 60) * 60
    const satz = W.frachtCentJeKmMin + w() * (W.frachtCentJeKmMax - W.frachtCentJeKmMin)
    // Einzelne Angebote zahlen weit über dem Üblichen: Ein Kunde hat es sehr eilig.
    const ausreisser =
      w() * 100 < W.ausreisserProzent ? W.ausreisserFaktorMin + w() * (W.ausreisserFaktorMax - W.ausreisserFaktorMin) : 1
    const faktor =
      // Teilladungen zahlen weniger, aber mehr als ihr Anteil am Laderaum.
      (W.auslastungsfaktorSockel + W.auslastungsfaktorSpanne * Math.max(paletten / W.maxPaletten, tonnen / W.maxTonnen)) *
      regel.preisfaktor * g.preisfaktor * (doppel ? W.doppelPreisfaktor : 1) * ausreisser
    const preis = Math.round(((W.frachtGrundpreis + route.km * satz) * faktor) / 500) * 500
    const angebot: Auftrag = {
      id: nummer++,
      art: sorte,
      gut: ware,
      braucht,
      kunde: aus(KUNDEN),
      von,
      nach,
      tonnen,
      paletten,
      preis,
      ladenAb,
      ladenBis: ladenAb + regel.ladefensterStunden * 60,
      // Nur Termingeschäft hat ein enges Lieferfenster.
      lieferAb: sorte === 'termin' ? lieferBis - W.lieferfensterStunden * 60 : ladenAb,
      lieferBis,
      zahlungszielTage: aus(W.zahlungszielTage),
      strafe: Math.round((preis * regel.strafeProzent) / 100),
    }
    angebote.push(angebot)
    zaehle(angebot)
    return true
  }

  for (;;) {
    let duenn = STAEDTE[0]
    for (const id of STAEDTE) if (anzahl.get(id)! < anzahl.get(duenn)!) duenn = id
    if (anzahl.get(duenn)! >= W.marktMindestens) break
    // Abholort im Umkreis der dünnsten Stadt, möglichst ohne volle Gegenden weiter zu füllen.
    const last = um.get(duenn)!.map((id) => [id, Math.max(...um.get(id)!.map((n) => anzahl.get(n)!))] as const)
    const grenze = Math.min(...last.map(([, n]) => n)) + 8
    const von = aus(last.filter(([, n]) => n <= grenze))[0]
    // Die meisten Ladungen sind kurzfristig, einige bis zu zwei Tage im Voraus.
    biete(von, () => s.minute + 60 + w() ** 2 * W.ladevorlaufStundenMax * 60)
  }

  // Folgeladungen: Ist der LKW unterwegs, gibt es auch für die Zeit und den Ort, an dem er frei wird, genug Auswahl.
  if (s.lkw.fahrt) {
    const start = plane(s)
    const nahe = STAEDTE.filter((id) => imUmkreis(start.ort, id, W.marktUmkreisKm))
    const frueh = start.ende + W.folgeAnfahrtStunden * 60
    let passend = angebote.filter((a) => !a.braucht && a.ladenAb >= frueh && imUmkreis(start.ort, a.von, W.marktUmkreisKm)).length
    for (let versuch = 0; nahe.length && passend < W.marktMindestens && versuch < 500; versuch++) {
      if (biete(aus(nahe), () => frueh + w() * 24 * 60) && !angebote[angebote.length - 1].braucht) passend++
    }
  }
  return { ...s, angebote, zufall, naechsteNummer: nummer }
}
