import R from '../data/lenkzeiten.json'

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

export type AbschnittArt = 'fahren' | 'pause' | 'tagesruhe' | 'wochenruhe'
export interface Abschnitt { art: AbschnittArt; start: number; dauer: number }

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

/**
 * Plant eine Fahrt regelkonform: fügt Pausen, Tages- und Wochenruhen ein.
 * Noch nicht genutzt: geteilte Pause, verkürzte Ruhezeiten, Zwei-Fahrer-Besatzung.
 */
export function planeFahrt(konto: Lenkkonto, start: number, fahrMinuten: number) {
  let k = zurWoche(konto, start)
  let jetzt = start
  let offen = Math.max(0, Math.round(fahrMinuten))
  const abschnitte: Abschnitt[] = []
  const stehen = (art: AbschnittArt, dauer: number) => {
    abschnitte.push({ art, start: jetzt, dauer })
    k = ruhen(k, jetzt, jetzt + dauer)
    jetzt += dauer
  }

  while (offen > 0) {
    k = zurWoche(k, jetzt)
    // 10-Stunden-Tag nur, wenn damit das Ziel noch erreicht wird.
    const darfVerlaengern = k.tagLenk > R.tagLenkMin || k.verlaengerungen < R.verlaengerungenJeWoche
    const tagGrenze = darfVerlaengern && k.tagLenk + offen <= R.tagLenkVerlaengertMin ? R.tagLenkVerlaengertMin : R.tagLenkMin
    const frei = {
      woche: Math.min(R.wocheLenkMin - k.wocheLenk, R.doppelwocheLenkMin - k.vorwocheLenk - k.wocheLenk),
      sechsTage: k.wochenruheEnde + R.spaetesteWochenruheNachMin - jetzt,
      tag: tagGrenze - k.tagLenk,
      // Die Tagesruhe muss innerhalb von 24 Stunden nach der letzten Ruhe abgeschlossen sein.
      schicht: k.schichtBeginn + 1440 - R.tagesruheMin - jetzt,
      block: R.lenkenBisPauseMin - k.blockLenk,
    }
    if (frei.sechsTage <= 0) stehen('wochenruhe', R.wochenruheMin)
    else if (frei.woche <= 0) stehen('wochenruhe', Math.max(R.wochenruheMin, wochenende(jetzt) - jetzt))
    else if (frei.tag <= 0 || frei.schicht <= 0) stehen('tagesruhe', R.tagesruheMin)
    else if (frei.block <= 0) stehen('pause', R.pauseMin)
    else {
      const dauer = Math.min(offen, wochenende(jetzt) - jetzt, ...Object.values(frei))
      const verlaengert = k.tagLenk <= R.tagLenkMin && k.tagLenk + dauer > R.tagLenkMin
      abschnitte.push({ art: 'fahren', start: jetzt, dauer })
      k = {
        ...k,
        blockLenk: k.blockLenk + dauer,
        tagLenk: k.tagLenk + dauer,
        wocheLenk: k.wocheLenk + dauer,
        verlaengerungen: k.verlaengerungen + (verlaengert ? 1 : 0),
      }
      jetzt += dauer
      offen -= dauer
    }
  }
  return { abschnitte, konto: k, ende: jetzt }
}
