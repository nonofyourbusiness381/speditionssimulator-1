import werte from '../data/spielwerte.json'
import { KANTEN, etappenLinie, findeRoute, gibtOrt, ort, punktAuf } from './netz'
import type { Meldung, Punkt, Spielstand } from './typen'

const MAX_MELDUNGEN = 50

export function neuesSpiel(seed: number): Spielstand {
  return {
    seed: seed >>> 0,
    minute: 0,
    lkw: { ort: werte.startOrt.wert, fahrt: null },
    meldungen: [],
    einstellungen: { pauseBeiAnkunft: true },
  }
}

const melde = (alt: Meldung[], neu: Meldung) => [neu, ...alt].slice(0, MAX_MELDUNGEN)

/** Phase 1: Der Start darf frei gewählt werden, der LKW wird dann dorthin gesetzt. */
export function starteFahrt(s: Spielstand, von: string, nach: string): Spielstand {
  if (s.lkw.fahrt || !gibtOrt(von) || !gibtOrt(nach)) return s
  const route = findeRoute(von, nach)
  if (!route) return s
  return {
    ...s,
    lkw: { ort: von, fahrt: { ...route, startMinute: s.minute } },
    meldungen: melde(s.meldungen, { minute: s.minute, art: 'abfahrt', von, nach }),
  }
}

export function naechstesEreignis(s: Spielstand): number | null {
  return s.lkw.fahrt ? s.lkw.fahrt.startMinute + s.lkw.fahrt.minuten : null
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
  const nach = s.lkw.fahrt!.nach
  return {
    stand: {
      ...s,
      minute: ziel,
      lkw: { ort: nach, fahrt: null },
      meldungen: melde(s.meldungen, { minute: ankunft, art: 'ankunft', nach }),
    },
    angehalten,
  }
}

/** Aktuelle Position; `minute` darf Bruchteile haben (flüssige Anzeige). */
export function lkwPosition(s: Spielstand, minute = s.minute): { pos: Punkt; aufFaehre: boolean } {
  const fahrt = s.lkw.fahrt
  if (!fahrt) return { pos: ort(s.lkw.ort).pos, aufFaehre: false }
  let rest = minute - fahrt.startMinute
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
