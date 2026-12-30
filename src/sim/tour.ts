/** Tourplanung: Teilstrecken, Vorschau über alle geplanten Halte und Vorkalkulation neuer Aufträge. */
import W from '../data/wirtschaft.json'
import { fixkostenTag, spesen, streckenKosten, summe, type Kosten } from './kosten'
import { planeFahrt, ruhen, type Lenkkonto, type Teil } from './lenkzeiten'
import { KANTEN, findeRoute, gibtOrt } from './netz'
import type { Auftrag, Fahrt, Halt, Route, Spielstand, Stoerung } from './typen'

export const ladeMinuten = (a: Auftrag) => Math.round(W.ladeGrundMinuten + a.paletten * W.ladeMinutenJePalette)

const fahrTeile = (r: Route | null): Teil[] =>
  (r?.etappen ?? []).flatMap((e): Teil[] => {
    const see = KANTEN[e.kante].faehreMin ?? 0
    const land: Teil = { art: 'fahren', minuten: e.minuten - see }
    return see ? [land, { art: 'faehre', minuten: see }] : [land]
  })

/** Schiebt Stau oder Panne nach der halben Fahrzeit ein. */
function mitStoerung(teile: Teil[], stoerungen: Stoerung[]): Teil[] {
  const unterwegs = stoerungen.filter((x) => x.art !== 'rampe')
  if (!unterwegs.length) return teile
  let halb = teile.reduce((s, t) => s + (t.art === 'warten' ? 0 : t.minuten), 0) / 2
  const neu: Teil[] = []
  let offen = true
  for (const t of teile) {
    if (offen && t.art === 'fahren' && t.minuten >= halb) {
      const vor = Math.round(halb)
      neu.push({ art: 'fahren', minuten: vor }, ...unterwegs, { art: 'fahren', minuten: t.minuten - vor })
      offen = false
    } else {
      neu.push(t)
      if (t.art !== 'warten') halb -= t.minuten
    }
  }
  return offen ? [...neu, ...unterwegs] : neu
}

/** Plant regelkonform die Strecke von `von` zum Halt, inklusive Laden bzw. Entladen. */
export function baueFahrt(
  konto: Lenkkonto, start: number, von: string, halt: Halt, a: Auftrag | null, tonnen: number, stoerungen: Stoerung[] = [],
): Fahrt | null {
  if (!gibtOrt(von) || !gibtOrt(halt.ort)) return null
  const route = findeRoute(von, halt.ort)
  if (!route && von !== halt.ort) return null

  const teile = mitStoerung(fahrTeile(route), stoerungen)
  if (a && halt.art !== 'fahrt') {
    teile.push({ art: 'warten', bis: halt.art === 'laden' ? a.ladenAb : a.lieferAb })
    teile.push(...stoerungen.filter((x) => x.art === 'rampe'), { art: 'arbeit', minuten: ladeMinuten(a) })
  }
  const plan = planeFahrt(konto, start, teile)
  return {
    von,
    nach: halt.ort,
    startMinute: start,
    etappen: route?.etappen ?? [],
    abschnitte: plan.abschnitte,
    km: route?.km ?? 0,
    faehreKm: route?.faehreKm ?? 0,
    tonnen,
    ende: plan.ende,
    kontoEnde: plan.konto,
    stoerungen,
    gemeldet: 0,
  }
}

export const ausgeruht = (s: Spielstand) => ruhen(s.lkw.konto, s.lkw.freiSeit, s.minute)

/** Die laufende Strecke, so wie man sie heute kennt: ohne Störungen, die noch nicht passiert sind. */
export function bekannteFahrt(s: Spielstand): Fahrt | null {
  const f = s.lkw.fahrt
  if (!f || !f.stoerungen.length || f.gemeldet >= f.stoerungen.length) return f
  const halt = s.lkw.halte[0]
  const a = s.lkw.auftraege.find((x) => x.id === halt.auftrag) ?? null
  const gemeldet = [...f.stoerungen].sort((x, y) => Number(x.art === 'rampe') - Number(y.art === 'rampe')).slice(0, f.gemeldet)
  return baueFahrt(s.lkw.konto, f.startMinute, f.von, halt, a, f.tonnen, gemeldet)
}

export interface Schritt {
  halt: Halt
  auftrag: Auftrag | null
  fahrt: Fahrt
  arbeitBeginn: number // Beginn des Ladens bzw. Entladens
  spaet: boolean // Zeitfenster verpasst
  tonnen: number // Ladung nach diesem Halt
  paletten: number
}

export interface Plan {
  schritte: Schritt[]
  ort: string
  ende: number
  konto: Lenkkonto
  kmLeer: number
  kmLast: number
  kosten: Kosten
  strafe: number // drohende Vertragsstrafen aller offenen Aufträge
  ladefensterVerpasst: number[] // Auftragsnummern
  ueberladen: boolean
}

/** Rechnet alle Halte der Reihe nach durch. Die laufende Strecke bleibt der erste Schritt. */
export function plane(s: Spielstand, halte: Halt[] = s.lkw.halte, auftraege: Auftrag[] = s.lkw.auftraege): Plan {
  const nach = new Map(auftraege.map((a) => [a.id, a]))
  // Geladen ist, was noch entladen, aber nicht mehr geladen werden muss.
  const zuLaden = new Set(halte.filter((h) => h.art === 'laden').map((h) => h.auftrag))
  let tonnen = 0, paletten = 0
  for (const a of auftraege) if (!zuLaden.has(a.id)) (tonnen += a.tonnen), (paletten += a.paletten)

  const laufend = bekannteFahrt(s)
  let ort = s.lkw.ort, minute = s.minute, konto = laufend ? s.lkw.konto : ausgeruht(s)
  let kmLeer = 0, kmLast = 0, ueberladen = false
  const kosten: Kosten = { diesel: 0, maut: 0, wartung: 0, spesen: 0 }
  const schritte: Schritt[] = []
  const strafen = new Map<number, number>(auftraege.filter((a) => a.zuSpaet).map((a) => [a.id, a.strafe]))
  const verpasst: number[] = []

  halte.forEach((halt, i) => {
    const a = halt.auftrag === null ? null : nach.get(halt.auftrag)!
    const fahrt = i === 0 && laufend ? laufend : baueFahrt(konto, minute, ort, halt, a, tonnen)!
    const arbeit = [...fahrt.abschnitte].reverse().find((x) => x.art === 'arbeit')
    const arbeitBeginn = a && arbeit ? arbeit.start : fahrt.ende
    const spaet = !!a && arbeitBeginn > (halt.art === 'laden' ? a.ladenBis : a.lieferBis)
    if (spaet) {
      strafen.set(a!.id, a!.strafe)
      if (halt.art === 'laden') verpasst.push(a!.id)
    }
    const teil = streckenKosten(fahrt.km, fahrt.tonnen)
    kosten.diesel += teil.diesel
    kosten.maut += teil.maut
    kosten.wartung += teil.wartung
    if (fahrt.tonnen > 0) kmLast += fahrt.km
    else kmLeer += fahrt.km
    if (a) {
      const vz = halt.art === 'laden' ? 1 : -1
      tonnen += vz * a.tonnen
      paletten += vz * a.paletten
      if (tonnen > W.maxTonnen || paletten > W.maxPaletten) ueberladen = true
    }
    ort = halt.ort
    minute = fahrt.ende
    konto = fahrt.kontoEnde
    schritte.push({ halt, auftrag: a, fahrt, arbeitBeginn, spaet, tonnen, paletten })
  })

  const seit = s.lkw.reise?.seit ?? s.minute
  kosten.spesen = halte.length ? spesen(minute - seit) : 0
  return {
    schritte, ort, ende: minute, konto, kmLeer, kmLast, kosten, ueberladen,
    strafe: [...strafen.values()].reduce((x, y) => x + y, 0),
    ladefensterVerpasst: verpasst,
  }
}

export type Ablehnung = 'zuSpaet' | 'ueberladen' | 'voll'

export interface Angebotspruefung {
  halte: Halt[] // beste Reihenfolge mit dem neuen Auftrag
  plan: Plan
  abholung: number
  lieferung: number
  kmLeer: number // zusätzlich gegenüber dem bisherigen Plan
  kmLast: number
  lenkMinuten: number
  kosten: Kosten
  strafe: number
  deckungsbeitrag: number
  ergebnis: number
  jeTag: number
  teilladung: boolean // fährt zusammen mit anderer Ladung
}

const lenkMinuten = (p: Plan) =>
  p.schritte.reduce((s, x) => s + x.fahrt.abschnitte.reduce((t, y) => t + (y.art === 'fahren' ? y.dauer : 0), 0), 0)

/**
 * Vorkalkulation: probiert jede Stelle im Plan für Laden und Entladen und nimmt die beste.
 * Alle Werte sind der Unterschied zum bisherigen Plan.
 */
export function pruefeAuftrag(s: Spielstand, a: Auftrag, basis = plane(s)): Angebotspruefung | Ablehnung {
  const alt = s.lkw.halte
  if (s.lkw.auftraege.length >= W.maxAuftraege) return 'voll'
  if (a.tonnen > W.maxTonnen || a.paletten > W.maxPaletten) return 'ueberladen'
  const auftraege = [...s.lkw.auftraege, a]
  const erster = s.lkw.fahrt ? 1 : 0 // die laufende Strecke wird nicht umgeleitet
  let beste: Angebotspruefung | null = null
  let grund: Ablehnung = 'zuSpaet'

  for (let i = erster; i <= alt.length; i++) {
    // Wer erst nach Ladeschluss frei ist, braucht spätere Stellen nicht zu prüfen.
    if (i > 0 && basis.schritte[i - 1].fahrt.ende > a.ladenBis) break
    for (let j = i; j <= alt.length; j++) {
      const halte: Halt[] = [
        ...alt.slice(0, i), { art: 'laden', auftrag: a.id, ort: a.von },
        ...alt.slice(i, j), { art: 'entladen', auftrag: a.id, ort: a.nach },
        ...alt.slice(j),
      ]
      const plan = plane(s, halte, auftraege)
      if (plan.ueberladen) {
        grund = 'ueberladen'
        continue
      }
      // Weder der neue noch ein angenommener Auftrag darf dadurch sein Ladefenster verpassen.
      if (plan.ladefensterVerpasst.some((id) => !basis.ladefensterVerpasst.includes(id))) continue
      const strafe = plan.strafe - basis.strafe
      const kosten: Kosten = {
        diesel: plan.kosten.diesel - basis.kosten.diesel,
        maut: plan.kosten.maut - basis.kosten.maut,
        wartung: plan.kosten.wartung - basis.kosten.wartung,
        spesen: plan.kosten.spesen - basis.kosten.spesen,
      }
      const deckungsbeitrag = a.preis - strafe - summe(kosten)
      const tage = Math.max(0, plan.ende - basis.ende) / 1440
      const ergebnis = deckungsbeitrag - Math.round(fixkostenTag() * tage)
      if (beste && ergebnis <= beste.ergebnis) continue
      const laden = plan.schritte[i], entladen = plan.schritte[j + 1]
      beste = {
        halte, plan, strafe, kosten, deckungsbeitrag, ergebnis,
        jeTag: ergebnis / Math.max(0.5, tage),
        abholung: laden.arbeitBeginn,
        lieferung: entladen.arbeitBeginn,
        kmLeer: plan.kmLeer - basis.kmLeer,
        kmLast: plan.kmLast - basis.kmLast,
        lenkMinuten: lenkMinuten(plan) - lenkMinuten(basis),
        teilladung: plan.schritte.slice(i, j + 1).some((x) => x.paletten > a.paletten),
      }
    }
  }
  return beste ?? grund
}
