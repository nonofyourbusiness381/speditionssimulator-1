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
export interface Fahrt extends Route { startMinute: number }

export type Meldung =
  | { minute: number; art: 'abfahrt'; von: string; nach: string }
  | { minute: number; art: 'ankunft'; nach: string }

export interface Spielstand {
  seed: number
  minute: number // Spielminuten seit Spielbeginn
  lkw: { ort: string; fahrt: Fahrt | null }
  meldungen: Meldung[] // neueste zuerst
  einstellungen: { pauseBeiAnkunft: boolean }
}
