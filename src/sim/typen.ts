import type { Abschnitt, Lenkkonto } from './lenkzeiten'
import type { Kosten } from './kosten'

export type OrtArt = 'stadt' | 'hafen' | 'grenze' | 'pass' | 'tunnel' | 'faehre'
export type Punkt = [number, number] // [Längengrad, Breitengrad]

export interface Ort { id: string; name: string; land: string; art: OrtArt; pos: Punkt }
export interface Kante {
  a: string
  b: string
  km: number // nur Straße
  faehreKm?: number
  faehreMin?: number
  laender: Record<string, number> // Straßenkilometer je Land
  linie: Punkt[]
}

export interface Etappe { kante: number; vorwaerts: boolean; minuten: number }
export interface Route { von: string; nach: string; etappen: Etappe[]; km: number; faehreKm: number; minuten: number }

export type Auftragsart = 'standard' | 'termin' | 'express'
export type Frachtgut = keyof typeof import('../data/wirtschaft.json')['frachtgut']
/** Was für den Auftrag fehlt: Gefahrgut-Schein, Kühlauflieger oder zweiter Fahrer. */
export type Bedarf = 'adr' | 'kuehl' | 'doppel'

/** Ein Frachtangebot bzw. angenommener Auftrag. */
export interface Auftrag {
  id: number
  art: Auftragsart
  gut: Frachtgut
  braucht: Bedarf | null
  kunde: string
  von: string
  nach: string
  tonnen: number
  paletten: number
  preis: number // Cent
  ladenAb: number
  ladenBis: number
  lieferAb: number // vorher nimmt der Empfänger nichts an
  lieferBis: number
  zahlungszielTage: number
  strafe: number // Cent, bei verspäteter Abholung oder Lieferung (einmal)
  zuSpaet?: boolean // Ladefenster verpasst
}

export type HaltArt = 'laden' | 'entladen' | 'fahrt' // 'fahrt': Leerfahrt ohne Auftrag
export interface Halt { art: HaltArt; auftrag: number | null; ort: string }

export interface Stoerung { art: 'stau' | 'panne' | 'rampe'; minuten: number }

/** Eine Teilstrecke: Fahrt zum nächsten Halt, Warten aufs Zeitfenster, Laden oder Entladen. */
export interface Fahrt {
  von: string
  nach: string
  startMinute: number
  etappen: Etappe[]
  abschnitte: Abschnitt[]
  km: number
  faehreKm: number
  tonnen: number // Ladung während dieser Strecke
  ende: number
  kontoEnde: Lenkkonto
  stoerungen: Stoerung[]
  gemeldet: number // schon gemeldete Störungen
}

/** Seit der LKW zuletzt losgefahren ist, bis er wieder steht. */
export interface Reise extends Kosten {
  seit: number
  preis: number
  strafe: number
  standgeld: number
  nach: string
}

export interface Rechnung { id: number; kunde: string; betrag: number; faellig: number; zahltAm: number }

export type Meldung = { minute: number } & (
  | { art: 'abfahrt'; von: string; nach: string }
  | { art: 'ankunft'; nach: string }
  | { art: 'absage'; kunde: string; cent: number }
  | { art: 'geliefert'; nach: string; cent: number; strafe: number; standgeld: number }
  | { art: 'geladen'; in: string; kunde: string }
  | { art: 'stoerung'; stoerung: Stoerung['art']; minuten: number; cent: number }
  | { art: 'zahlung'; kunde: string; cent: number }
  | { art: 'fixkosten'; cent: number }
  | { art: 'konto'; cent: number } // Konto im Minus
  | { art: 'insolvent' }
)

export interface Buchhaltung {
  erloese: number
  diesel: number
  maut: number
  wartung: number
  spesen: number
  personal: number
  fahrzeug: number // Versicherung und Steuer
  gemeinkosten: number
  zinsen: number
  touren: number
  kmLeer: number
  kmLast: number
}

export interface Spielstand {
  seed: number
  zufall: number // Zustand des Zufallsgenerators
  minute: number // Spielminuten seit Spielbeginn
  firma: { name: string; sitz: string } // leerer Name: noch nicht gegründet
  kontostand: number
  restschuld: number
  insolvenzAb: number | null
  insolvent: boolean
  lkw: {
    ort: string
    fahrt: Fahrt | null // zum ersten Eintrag in `halte`
    halte: Halt[]
    auftraege: Auftrag[] // angenommen und noch nicht geliefert
    reise: Reise | null
    konto: Lenkkonto
    freiSeit: number
  }
  angebote: Auftrag[]
  rechnungen: Rechnung[]
  buch: Buchhaltung
  letzteNachkalkulation: Reise | null
  naechsteNummer: number
  meldungen: Meldung[] // neueste zuerst
  einstellungen: { pauseBeiAnkunft: boolean; pauseBeiStoerung: boolean }
}
