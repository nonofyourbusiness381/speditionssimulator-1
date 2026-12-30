import W from '../data/wirtschaft.json'
import type { Tour } from './typen'

export interface Kosten { diesel: number; maut: number; wartung: number; spesen: number }

export const summe = (k: Kosten) => k.diesel + k.maut + k.wartung + k.spesen

/** Variable Kosten einer Tour in Cent. */
export function tourKosten(t: Pick<Tour, 'kmLeer' | 'kmLast' | 'startMinute' | 'ende'> & { auftrag?: { tonnen: number } | null }): Kosten {
  const km = t.kmLeer + t.kmLast
  // Der Verbrauch steigt mit dem Gewicht der Ladung.
  const beladen = W.literJe100kmLeer + (t.auftrag?.tonnen ?? 0) * W.literJe100kmJeTonne
  const liter = (t.kmLeer * W.literJe100kmLeer + t.kmLast * beladen) / 100
  const dauer = t.ende - t.startMinute
  // Vereinfacht: volle 24 Stunden = Tagessatz und Übernachtung, Rest über 8 Stunden = kleine Pauschale.
  const tage = Math.floor(dauer / 1440)
  return {
    diesel: Math.round(liter * W.dieselCentJeLiter),
    maut: Math.round((km * W.mautZehntelCentJeKm) / 10),
    wartung: km * W.wartungReifenCentJeKm,
    spesen: tage * (W.spesenTag + W.spesenNacht) + (dauer - tage * 1440 > 480 ? W.spesenKurz : 0),
  }
}

export const personalMonat = () => Math.round((W.lohnBruttoMonat * (100 + W.arbeitgeberProzent)) / 100)

/** Gleichbleibende Kreditrate (Annuität). */
export function kreditRate(): number {
  const z = W.kreditZinsProzent / 1200
  return Math.round((W.kredit * z) / (1 - (1 + z) ** -W.kreditMonate))
}

export const fixkostenMonat = () => personalMonat() + W.versicherungMonat + W.kfzSteuerMonat + W.gemeinkostenMonat + kreditRate()
/** Anteil der Fixkosten je Kalendertag, für die Kalkulation. */
export const fixkostenTag = () => Math.round((fixkostenMonat() * 12) / 365)
