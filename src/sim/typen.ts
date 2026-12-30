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

/** Ein Frachtangebot (ein Auftrag je Fahrt). */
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
  lieferBis: number
  zahlungszielTage: number
  strafe: number // Cent, bei verspäteter Lieferung
}

/** Laufende Tour: mit Auftrag (Anfahrt, Laden, Transport, Entladen) oder reine Leerfahrt. */
export interface Tour {
  von: string
  nach: string
  auftrag: Auftrag | null
  startMinute: number
  etappen: Etappe[]
  abschnitte: Abschnitt[]
  kmLeer: number
  kmLast: number
  faehreKm: number
  ankunftKunde: number // Ankunft am Lieferort, vor dem Entladen
  ende: number
  kontoEnde: Lenkkonto
}

export interface Rechnung { id: number; kunde: string; betrag: number; faellig: number; zahltAm: number }

export type Meldung = { minute: number } & (
  | { art: 'abfahrt'; von: string; nach: string }
  | { art: 'ankunft'; nach: string }
  | { art: 'absage'; kunde: string; cent: number }
  | { art: 'geliefert'; nach: string; cent: number; strafe: number }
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
  lkw: { ort: string; fahrt: Tour | null; folge: Auftrag[]; konto: Lenkkonto; freiSeit: number }
  angebote: Auftrag[]
  rechnungen: Rechnung[]
  buch: Buchhaltung
  letzteNachkalkulation: (Kosten & { preis: number; strafe: number; nach: string }) | null
  naechsteNummer: number
  meldungen: Meldung[] // neueste zuerst
  einstellungen: { pauseBeiAnkunft: boolean }
}
