import R from '../data/lenkzeiten.json'
import { naechstesVerbot, verbotBis } from './kalender'

/** Lenkzeitkonto eines Fahrers. Alle Zeiten in Spielminuten. */
export interface Lenkkonto {
  blockLenk: number // seit der letzten Pause
  tagLenk: number // seit der letzten Tagesruhe
  schichtBeginn: number // Ende der letzten Tages- oder Wochenruhe
  woche: number // laufende Kalenderwoche
  wocheLenk: number
  vorwocheLenk: number
  verlaengerungen: number // 10-Stunden-Tage in dieser Woche
  wochenruheEnde: number
}

export type AbschnittArt = 'fahren' | 'faehre' | 'arbeit' | 'warten' | 'pause' | 'tagesruhe' | 'wochenruhe' | 'fahrverbot' | 'stau' | 'panne' | 'rampe'
/** Stau zählt als Lenkzeit; Arbeit, Panne und Rampenwartezeit zählen nicht als Ruhe. */
const lenkt = (a: AbschnittArt) => a === 'fahren' || a === 'stau'
const keineRuhe = (a: AbschnittArt) => a === 'arbeit' || a === 'panne' || a === 'rampe'
export interface Abschnitt { art: AbschnittArt; start: number; dauer: number }
export type Teil =
  | { art: 'fahren' | 'faehre' | 'arbeit' | 'stau' | 'panne' | 'rampe'; minuten: number }
  | { art: 'warten'; bis: number } // Standzeit bis zu einem Zeitpunkt, z. B. Ladefenster

const WOCHE = 7 * 24 * 60
const SPIELSTART_NACH_MONTAG_0 = 6 * 60 // Spielbeginn ist Montag, 6 Uhr
export const wocheVon = (minute: number) => Math.floor((minute + SPIELSTART_NACH_MONTAG_0) / WOCHE)
const wochenende = (minute: number) => (wocheVon(minute) + 1) * WOCHE - SPIELSTART_NACH_MONTAG_0

export function neuesKonto(minute = 0): Lenkkonto {
  return { blockLenk: 0, tagLenk: 0, schichtBeginn: minute, woche: wocheVon(minute), wocheLenk: 0, vorwocheLenk: 0, verlaengerungen: 0, wochenruheEnde: minute }
}

function zurWoche(k: Lenkkonto, minute: number): Lenkkonto {
  const woche = wocheVon(minute)
  if (woche === k.woche) return k
  return { ...k, woche, vorwocheLenk: woche === k.woche + 1 ? k.wocheLenk : 0, wocheLenk: 0, verlaengerungen: 0 }
}

/** Verbucht eine Standzeit ohne Arbeit: je nach Länge zählt sie als Pause, Tages- oder Wochenruhe. */
export function ruhen(konto: Lenkkonto, von: number, bis: number): Lenkkonto {
  let k = zurWoche(konto, bis)
  const dauer = bis - von
  if (dauer >= R.pauseMin) k = { ...k, blockLenk: 0 }
  if (dauer >= R.tagesruheMin) k = { ...k, tagLenk: 0, schichtBeginn: bis }
  if (dauer >= R.wochenruheMin) k = { ...k, wochenruheEnde: bis }
  return k
}

function lenken(k: Lenkkonto, dauer: number): Lenkkonto {
  const verlaengert = k.tagLenk <= R.tagLenkMin && k.tagLenk + dauer > R.tagLenkMin
  return {
    ...k,
    blockLenk: k.blockLenk + dauer,
    tagLenk: k.tagLenk + dauer,
    wocheLenk: k.wocheLenk + dauer,
    verlaengerungen: k.verlaengerungen + (verlaengert ? 1 : 0),
  }
}

/** Kontostand des Fahrers zu einem Zeitpunkt innerhalb einer geplanten Fahrt. */
export function kontoBei(konto: Lenkkonto, abschnitte: Abschnitt[], minute: number): Lenkkonto {
  let k = konto
  for (const a of abschnitte) {
    if (a.start >= minute) break
    const bis = Math.min(minute, a.start + a.dauer)
    k = zurWoche(k, a.start)
    if (lenkt(a.art)) k = lenken(k, bis - a.start)
    else if (!keineRuhe(a.art)) k = ruhen(k, a.start, bis)
  }
  return zurWoche(k, minute)
}

/**
 * Plant eine Fahrt regelkonform: fügt Pausen, Tages- und Wochenruhen ein.
 * Eine Fähre zählt als Standzeit (vereinfacht).
 * Noch nicht genutzt: geteilte Pause, verkürzte Ruhezeiten, Zwei-Fahrer-Besatzung.
 */
export function planeFahrt(konto: Lenkkonto, start: number, teile: number | Teil[]) {
  let k = zurWoche(konto, start)
  let jetzt = start
  const liste = typeof teile === 'number' ? [{ art: 'fahren' as const, minuten: teile }] : teile
  let lenkRest = liste.reduce((s, t) => s + (t.art === 'fahren' ? t.minuten : 0), 0)
  const abschnitte: Abschnitt[] = []
  const anhaengen = (art: AbschnittArt, dauer: number) => {
    const letzter = abschnitte[abschnitte.length - 1]
    if (art === 'fahren' && letzter?.art === 'fahren') letzter.dauer += dauer
    else abschnitte.push({ art, start: jetzt, dauer })
    // Laden und Entladen ist Arbeitszeit und zählt nicht als Ruhe.
    if (lenkt(art)) k = lenken(k, dauer)
    else if (!keineRuhe(art)) k = ruhen(k, jetzt, jetzt + dauer)
    jetzt += dauer
  }

  for (const teil of liste) {
    if (teil.art === 'warten') {
      if (teil.bis > jetzt) anhaengen('warten', teil.bis - jetzt)
      continue
    }
    if (teil.art !== 'fahren') {
      anhaengen(teil.art, teil.minuten)
      continue
    }
    let offen = Math.max(0, Math.round(teil.minuten))
    while (offen > 0) {
      k = zurWoche(k, jetzt)
      const verbot = verbotBis(jetzt)
      if (verbot !== null) {
        anhaengen('fahrverbot', verbot - jetzt)
        continue
      }
      // 10-Stunden-Tag nur, wenn damit das Ziel noch erreicht wird.
      const darfVerlaengern = k.tagLenk > R.tagLenkMin || k.verlaengerungen < R.verlaengerungenJeWoche
      const tagGrenze = darfVerlaengern && k.tagLenk + lenkRest <= R.tagLenkVerlaengertMin ? R.tagLenkVerlaengertMin : R.tagLenkMin
      const frei = {
        woche: Math.min(R.wocheLenkMin - k.wocheLenk, R.doppelwocheLenkMin - k.vorwocheLenk - k.wocheLenk),
        sechsTage: k.wochenruheEnde + R.spaetesteWochenruheNachMin - jetzt,
        tag: tagGrenze - k.tagLenk,
        // Die Tagesruhe muss innerhalb von 24 Stunden nach der letzten Ruhe abgeschlossen sein.
        schicht: k.schichtBeginn + 1440 - R.tagesruheMin - jetzt,
        block: R.lenkenBisPauseMin - k.blockLenk,
      }
      if (frei.sechsTage <= 0) anhaengen('wochenruhe', R.wochenruheMin)
      else if (frei.woche <= 0) anhaengen('wochenruhe', Math.max(R.wochenruheMin, wochenende(jetzt) - jetzt))
      else if (frei.tag <= 0 || frei.schicht <= 0) anhaengen('tagesruhe', R.tagesruheMin)
      else if (frei.block <= 0) anhaengen('pause', R.pauseMin)
      else {
        const dauer = Math.min(offen, wochenende(jetzt) - jetzt, naechstesVerbot(jetzt) - jetzt, ...Object.values(frei))
        anhaengen('fahren', dauer)
        offen -= dauer
        lenkRest -= dauer
      }
    }
  }
  return { abschnitte, konto: k, ende: jetzt }
}
