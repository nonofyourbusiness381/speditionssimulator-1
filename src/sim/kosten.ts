import W from '../data/wirtschaft.json'

export interface Kosten { diesel: number; maut: number; wartung: number; spesen: number }

export const summe = (k: Kosten) => k.diesel + k.maut + k.wartung + k.spesen

/** Kosten, die je Kilometer einer Teilstrecke anfallen (ohne Spesen), in Cent. */
export function streckenKosten(km: number, tonnen: number): Kosten {
  // Der Verbrauch steigt mit dem Gewicht der Ladung.
  const liter = (km * (W.literJe100kmLeer + tonnen * W.literJe100kmJeTonne)) / 100
  return {
    diesel: Math.round(liter * W.dieselCentJeLiter),
    maut: Math.round((km * W.mautZehntelCentJeKm) / 10),
    wartung: km * W.wartungReifenCentJeKm,
    spesen: 0,
  }
}

/** Vereinfacht: volle 24 Stunden = Tagessatz und Übernachtung, Rest über 8 Stunden = kleine Pauschale. */
export function spesen(dauer: number): number {
  const tage = Math.floor(dauer / 1440)
  return tage * (W.spesenTag + W.spesenNacht) + (dauer - tage * 1440 > 480 ? W.spesenKurz : 0)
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
