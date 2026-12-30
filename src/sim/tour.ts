import W from '../data/wirtschaft.json'
import { fixkostenTag, summe, tourKosten } from './kosten'
import { planeFahrt, ruhen, type Lenkkonto, type Teil } from './lenkzeiten'
import { KANTEN, findeRoute, gibtOrt } from './netz'
import type { Auftrag, Route, Spielstand, Tour } from './typen'

const fahrTeile = (r: Route | null): Teil[] =>
  (r?.etappen ?? []).flatMap((e): Teil[] => {
    const see = KANTEN[e.kante].faehreMin ?? 0
    const land: Teil = { art: 'fahren', minuten: e.minuten - see }
    return see ? [land, { art: 'faehre', minuten: see }] : [land]
  })

/** Plant eine Tour regelkonform ab `start`. Ohne Auftrag ist es eine Leerfahrt nach `nach`. */
export function baueTour(konto: Lenkkonto, start: number, von: string, nach: string, auftrag: Auftrag | null): Tour | null {
  if (!gibtOrt(von) || !gibtOrt(nach)) return null
  const ziel = auftrag ? auftrag.nach : nach
  const anfahrt = findeRoute(von, auftrag ? auftrag.von : nach)
  const last = auftrag ? findeRoute(auftrag.von, auftrag.nach) : null
  if (auftrag ? !last : !anfahrt) return null

  const teile: Teil[] = fahrTeile(anfahrt)
  if (auftrag)
    teile.push(
      { art: 'warten', bis: auftrag.ladenAb },
      { art: 'arbeit', minuten: W.ladeMinuten },
      ...fahrTeile(last),
      { art: 'arbeit', minuten: W.entladeMinuten },
    )
  const plan = planeFahrt(konto, start, teile)
  const entladen = auftrag ? plan.abschnitte[plan.abschnitte.length - 1].start : plan.ende
  return {
    von,
    nach: ziel,
    auftrag,
    startMinute: start,
    etappen: [...(anfahrt?.etappen ?? []), ...(last?.etappen ?? [])],
    abschnitte: plan.abschnitte,
    kmLeer: anfahrt?.km ?? 0,
    kmLast: last?.km ?? 0,
    faehreKm: (anfahrt?.faehreKm ?? 0) + (last?.faehreKm ?? 0),
    ankunftKunde: entladen,
    ende: plan.ende,
    kontoEnde: plan.konto,
  }
}

export const ausgeruht = (s: Spielstand) => ruhen(s.lkw.konto, s.lkw.freiSeit, s.minute)

/** Die schon angenommenen Folgetouren, so wie sie nacheinander gefahren werden. */
export function folgeTouren(s: Spielstand): Tour[] {
  const touren: Tour[] = []
  let vorher = s.lkw.fahrt
  for (const a of s.lkw.folge) {
    if (!vorher) break
    vorher = baueTour(vorher.kontoEnde, vorher.ende, vorher.nach, a.nach, a)!
    touren.push(vorher)
  }
  return touren
}

/** Wo, wann und mit welchem Lenkzeitkonto die nächste neue Tour beginnen würde. */
export function naechsterStart(s: Spielstand) {
  const letzte = folgeTouren(s).pop() ?? s.lkw.fahrt
  return letzte
    ? { ort: letzte.nach, minute: letzte.ende, konto: letzte.kontoEnde }
    : { ort: s.lkw.ort, minute: s.minute, konto: ausgeruht(s) }
}

/** Vorkalkulation: Was bringt dieser Auftrag als nächste Tour (sofort oder nach den geplanten)? */
export function kalkuliere(s: Spielstand, a: Auftrag, ab = naechsterStart(s)) {
  const tour = baueTour(ab.konto, ab.minute, ab.ort, a.nach, a)!
  // Erster Ladebeginn: danach ist die Frage, ob wir rechtzeitig am Ladeort waren.
  const laden = tour.abschnitte.find((x) => x.art === 'arbeit')!.start
  const kosten = tourKosten(tour)
  const strafe = tour.ankunftKunde > a.lieferBis ? a.strafe : 0
  const deckungsbeitrag = a.preis - strafe - summe(kosten)
  const tage = Math.max(0.5, (tour.ende - tour.startMinute) / 1440)
  const ergebnis = deckungsbeitrag - Math.round(fixkostenTag() * tage)
  return { tour, kosten, strafe, deckungsbeitrag, ergebnis, jeTag: ergebnis / tage, zuSpaetZumLaden: laden > a.ladenBis }
}
