import werte from '../data/spielwerte.json'
import { KANTEN, etappenLinie, findeRoute, gibtOrt, ort, punktAuf } from './netz'
import { kontoBei, neuesKonto, planeFahrt, ruhen, type Lenkkonto, type Teil } from './lenkzeiten'
import type { Fahrt, Meldung, Punkt, Route, Spielstand } from './typen'

const MAX_MELDUNGEN = 50

export function neuesSpiel(seed: number): Spielstand {
  return {
    seed: seed >>> 0,
    minute: 0,
    lkw: { ort: werte.startOrt.wert, fahrt: null, konto: neuesKonto(), freiSeit: 0 },
    meldungen: [],
    einstellungen: { pauseBeiAnkunft: true },
  }
}

const melde = (alt: Meldung[], neu: Meldung) => [neu, ...alt].slice(0, MAX_MELDUNGEN)

/** Ergänzt eine Route um Pausen und Ruhezeiten. */
export function mitLenkzeiten(route: Route, konto: Lenkkonto, startMinute: number): Fahrt {
  const teile = route.etappen.flatMap((e): Teil[] => {
    const see = KANTEN[e.kante].faehreMin ?? 0
    const land: Teil = { art: 'fahren', minuten: e.minuten - see }
    return see ? [land, { art: 'faehre', minuten: see }] : [land]
  })
  const plan = planeFahrt(konto, startMinute, teile)
  return { ...route, startMinute, abschnitte: plan.abschnitte, kontoEnde: plan.konto, ende: plan.ende }
}

const ausgeruht = (s: Spielstand) => ruhen(s.lkw.konto, s.lkw.freiSeit, s.minute)

/** Vorschau: so würde die Fahrt aussehen, wenn sie jetzt beginnt. */
export function planeTour(s: Spielstand, von: string, nach: string): Fahrt | null {
  const route = findeRoute(von, nach)
  return route && mitLenkzeiten(route, ausgeruht(s), s.minute)
}

/** Der Start darf vorerst frei gewählt werden, der LKW wird dann dorthin gesetzt. */
export function starteFahrt(s: Spielstand, von: string, nach: string): Spielstand {
  if (s.lkw.fahrt || !gibtOrt(von) || !gibtOrt(nach)) return s
  const fahrt = planeTour(s, von, nach)
  if (!fahrt) return s
  return {
    ...s,
    lkw: { ort: von, fahrt, konto: ausgeruht(s), freiSeit: s.minute },
    meldungen: melde(s.meldungen, { minute: s.minute, art: 'abfahrt', von, nach }),
  }
}

export function naechstesEreignis(s: Spielstand): number | null {
  return s.lkw.fahrt ? s.lkw.fahrt.ende : null
}

export const abschnittBei = (f: Fahrt, minute: number) => f.abschnitte.find((a) => minute < a.start + a.dauer)

export function lenkkonto(s: Spielstand, minute = s.minute): Lenkkonto {
  const { konto, fahrt, freiSeit } = s.lkw
  return fahrt ? kontoBei(konto, fahrt.abschnitte, minute) : ruhen(konto, freiSeit, minute)
}

/**
 * Lässt die Zeit um ganze Minuten laufen. Tritt dabei ein Ereignis ein, das pausieren soll,
 * bleibt die Uhr genau dort stehen und `angehalten` ist true.
 */
export function vorruecken(s: Spielstand, minuten: number): { stand: Spielstand; angehalten: boolean } {
  let ziel = s.minute + Math.max(0, Math.floor(minuten))
  const ankunft = naechstesEreignis(s)
  if (ankunft === null || ziel < ankunft) return { stand: { ...s, minute: ziel }, angehalten: false }
  const angehalten = s.einstellungen.pauseBeiAnkunft
  if (angehalten) ziel = ankunft
  const { nach, kontoEnde } = s.lkw.fahrt!
  return {
    stand: {
      ...s,
      minute: ziel,
      lkw: { ort: nach, fahrt: null, konto: kontoEnde, freiSeit: ankunft },
      meldungen: melde(s.meldungen, { minute: ankunft, art: 'ankunft', nach }),
    },
    angehalten,
  }
}

/** Aktuelle Position; `minute` darf Bruchteile haben (flüssige Anzeige). */
export function lkwPosition(s: Spielstand, minute = s.minute): { pos: Punkt; aufFaehre: boolean } {
  const fahrt = s.lkw.fahrt
  if (!fahrt) return { pos: ort(s.lkw.ort).pos, aufFaehre: false }
  // Nur Fahr- und Fährzeit bringen den LKW voran.
  let rest = 0
  for (const a of fahrt.abschnitte)
    if (a.art === 'fahren' || a.art === 'faehre') rest += Math.max(0, Math.min(a.dauer, minute - a.start))
  for (const e of fahrt.etappen) {
    if (rest <= e.minuten) {
      const t = e.minuten ? rest / e.minuten : 1
      return { pos: punktAuf(etappenLinie(e), t), aufFaehre: istFaehrEtappe(e.kante) }
    }
    rest -= e.minuten
  }
  return { pos: ort(fahrt.nach).pos, aufFaehre: false }
}

const istFaehrEtappe = (i: number) => (KANTEN[i].faehreKm ?? 0) > KANTEN[i].km

/** Kalenderzeit zur Spielminute. Immer in UTC rechnen, damit das Ergebnis überall gleich ist. */
export const datum = (minute: number) => new Date(Date.parse(werte.startzeit.wert) + Math.floor(minute) * 60_000)
