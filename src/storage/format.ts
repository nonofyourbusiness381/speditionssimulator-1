import { neuesKonto, type Lenkkonto } from '../sim/lenkzeiten'
import { findeRoute, gibtOrt } from '../sim/netz'
import { mitLenkzeiten } from '../sim/spiel'
import type { Meldung, Spielstand } from '../sim/typen'

export const VERSION = 2
const KENNUNG = 'speditionssimulator'

export interface Speicherdatei { format: typeof KENNUNG; version: number; gespeichertAm: string; stand: Spielstand }

export function verpacken(stand: Spielstand, jetzt = new Date()): Speicherdatei {
  return { format: KENNUNG, version: VERSION, gespeichertAm: jetzt.toISOString(), stand }
}

// MIGRATIONEN[n] hebt einen Spielstand von Version n auf n+1.
// Bei jeder Änderung am Aufbau: VERSION erhöhen und hier einen Schritt ergänzen.
const MIGRATIONEN: Record<number, (stand: any) => any> = {
  // 1 → 2: Lenkzeitkonto ergänzt
  1: (s) => {
    const seit = s?.lkw?.fahrt?.startMinute ?? s?.minute
    return { ...s, lkw: { ...s?.lkw, konto: neuesKonto(seit), freiSeit: seit } }
  },
}

export class SpeicherFehler extends Error {
  constructor(public grund: 'fremd' | 'zuNeu' | 'beschaedigt') {
    super(grund)
  }
}

const ganz = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0

/** Prüft fremde Daten (Datei oder Datenbank) und liefert einen gültigen Spielstand. */
export function auspacken(daten: unknown): Spielstand {
  const d = daten as Speicherdatei
  if (!d || d.format !== KENNUNG || !ganz(d.version)) throw new SpeicherFehler('fremd')
  if (d.version > VERSION) throw new SpeicherFehler('zuNeu')
  let s: any = d.stand
  for (let v = d.version; v < VERSION; v++) s = MIGRATIONEN[v](s)
  if (!s || !ganz(s.seed) || !ganz(s.minute) || !s.lkw || !gibtOrt(s.lkw.ort) || !Array.isArray(s.meldungen))
    throw new SpeicherFehler('beschaedigt')

  const konto = s.lkw.konto as Lenkkonto
  if (!ganz(s.lkw.freiSeit) || !konto || !Object.keys(neuesKonto()).every((n) => ganz(konto[n as keyof Lenkkonto])))
    throw new SpeicherFehler('beschaedigt')

  // Eine laufende Fahrt wird aus Start und Ziel neu berechnet, falls sich das Straßennetz geändert hat.
  let fahrt = null
  if (s.lkw.fahrt) {
    const { von, nach, startMinute } = s.lkw.fahrt
    if (!gibtOrt(von) || !gibtOrt(nach) || !ganz(startMinute)) throw new SpeicherFehler('beschaedigt')
    const route = findeRoute(von, nach)
    if (!route) throw new SpeicherFehler('beschaedigt')
    fahrt = mitLenkzeiten(route, konto, startMinute)
  }
  const meldungen = (s.meldungen as Meldung[]).filter(
    (m) => m && ganz(m.minute) && gibtOrt(m.nach) && (m.art === 'ankunft' || (m.art === 'abfahrt' && gibtOrt(m.von))),
  )
  return {
    seed: s.seed,
    minute: s.minute,
    lkw: { ort: s.lkw.ort, fahrt, konto, freiSeit: s.lkw.freiSeit },
    meldungen,
    einstellungen: { pauseBeiAnkunft: s.einstellungen?.pauseBeiAnkunft !== false },
  }
}
