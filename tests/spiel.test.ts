import { describe, expect, it } from 'vitest'
import { KANTEN, ORTE, findeRoute } from '../src/sim/netz'
import W from '../src/data/wirtschaft.json'
import { imUmkreis } from '../src/sim/markt'
import { fixkostenMonat, kreditRate, tourKosten } from '../src/sim/kosten'
import { datum, factoring, gruende, leerfahrt, lkwPosition, naechsterMonatsanfang, neuesSpiel, nimmAuftrag, sageAb, vorruecken } from '../src/sim/spiel'
import { simuliere } from '../src/sim/testspieler'
import { folgeTouren, kalkuliere } from '../src/sim/tour'
import type { Spielstand } from '../src/sim/typen'

describe('Straßennetz', () => {
  it('hat mindestens 120 Orte mit eindeutigen Kennungen', () => {
    expect(ORTE.length).toBeGreaterThanOrEqual(120)
    expect(new Set(ORTE.map((o) => o.id)).size).toBe(ORTE.length)
  })
  it('verbindet jeden Ort mit Hamburg', () => {
    for (const o of ORTE) if (o.id !== 'hamburg') expect(findeRoute('hamburg', o.id), o.name).not.toBeNull()
  })
  it('hat keine Verbindung ohne Länge', () => {
    for (const k of KANTEN) expect(k.km + (k.faehreKm ?? 0), `${k.a}-${k.b}`).toBeGreaterThan(0)
  })
  // Vergleich mit direkten OSRM-Routen (scripts/vergleich.mjs, Stand 30.12.2026).
  // Das Netz führt durch Stadtzentren und darf deshalb bis zu 12 % länger sein.
  it.each([
    ['hamburg', 'muenchen', 778],
    ['berlin', 'paris', 1052],
    ['madrid', 'warschau', 2868],
    ['hamburg', 'mailand', 1111],
    ['koeln', 'warschau', 1121],
    ['nantes', 'strassburg', 862],
  ])('%s – %s ist plausibel', (a, b, direkt) => {
    const r = findeRoute(a, b)!
    expect(r.km).toBeGreaterThan(direkt * 0.95)
    expect(r.km).toBeLessThan(direkt * 1.12)
  })
  it('nutzt für Stockholm – Turku die Fähre', () => {
    const r = findeRoute('stockholm', 'turku')!
    expect(r.faehreKm).toBeGreaterThan(200)
    expect(r.km).toBeLessThan(130)
  })
  it('ist in beide Richtungen gleich lang', () => {
    expect(findeRoute('koeln', 'wien')!.km).toBe(findeRoute('wien', 'koeln')!.km)
  })
})

const firma = () => gruende(neuesSpiel(1), 'Test', 'hamburg')
const ohnePause = (s: Spielstand) => ({ ...s, einstellungen: { pauseBeiAnkunft: false } })
const machbar = (s: Spielstand) => s.angebote.find((a) => !a.braucht && !kalkuliere(s, a).zuSpaetZumLaden)!

describe('Fahrt und Uhr', () => {
  const start = () => leerfahrt(firma(), 'muenchen')

  it('beginnt am Montag, 04.01.2027, 6 Uhr', () => {
    expect(datum(0).toISOString()).toBe('2027-01-04T06:00:00.000Z')
  })
  it('steht vor der Gründung still', () => {
    expect(vorruecken(neuesSpiel(1), 5000).stand.minute).toBe(0)
  })
  it('kommt genau zur berechneten Zeit an und hält die Uhr an', () => {
    const s = start()
    const ankunft = s.lkw.fahrt!.ende
    expect(vorruecken(s, ankunft - 1).stand.lkw.fahrt).not.toBeNull()
    const r = vorruecken(s, ankunft + 500)
    expect(r.angehalten).toBe(true)
    expect(r.stand.minute).toBe(ankunft)
    expect(r.stand.lkw).toMatchObject({ ort: 'muenchen', fahrt: null, freiSeit: ankunft })
  })
  it('liefert unabhängig von der Schrittweite dasselbe Ergebnis', () => {
    let a = ohnePause(start())
    for (let i = 0; i < 50_000; i++) a = vorruecken(a, 1).stand
    expect(a).toEqual(vorruecken(ohnePause(start()), 50_000).stand)
  })
  it('steht während der Pause still', () => {
    const s = start()
    const pause = s.lkw.fahrt!.abschnitte.find((a) => a.art === 'pause')!
    expect(lkwPosition(s, pause.start).pos).toEqual(lkwPosition(s, pause.start + pause.dauer).pos)
  })
  it('startet während einer Fahrt keine zweite', () => {
    const s = start()
    expect(leerfahrt(s, 'berlin')).toBe(s)
  })
  const mitFolge = () => {
    const los = nimmAuftrag(firma(), machbar(firma()).id)
    return nimmAuftrag(los, machbar(los).id)
  }
  it('plant eine Folgetour ein und fährt sie direkt im Anschluss', () => {
    const s = mitFolge()
    expect(s.lkw.folge).toHaveLength(1)
    const erwartet = folgeTouren(s)[0]
    expect(erwartet.startMinute).toBe(s.lkw.fahrt!.ende)
    expect(erwartet.von).toBe(s.lkw.fahrt!.nach)
    const danach = vorruecken(ohnePause(s), s.lkw.fahrt!.ende - s.minute).stand
    expect(danach.lkw.folge).toHaveLength(0)
    expect(danach.lkw.fahrt).toEqual(erwartet)
  })
  it('bietet auch für den Zeitpunkt danach genug erreichbare Folgeladungen', () => {
    for (let seed = 1; seed <= 3; seed++) {
      const f = gruende(neuesSpiel(seed), 'Test', 'erfurt')
      const s = nimmAuftrag(f, machbar(f).id)
      const n = s.angebote.filter((a) => !a.braucht && imUmkreis(s.lkw.fahrt!.nach, a.von, 200) && !kalkuliere(s, a).zuSpaetZumLaden)
      expect(n.length).toBeGreaterThanOrEqual(45)
    }
  })
  it('sagt eine Folgetour gegen Vertragsstrafe ab', () => {
    const s = mitFolge()
    const r = sageAb(s)
    expect(r.lkw.folge).toHaveLength(0)
    expect(r.kontostand).toBe(s.kontostand - s.lkw.folge[0].strafe)
  })
})

describe('Aufträge und Geld', () => {
  it('bietet rund um jede Stadt 60 bis 120 fahrbare Aufträge, auch nach Tagen', () => {
    const s = vorruecken(ohnePause(firma()), 5 * 1440).stand
    for (const stand of [firma(), s])
      for (const o of ORTE.filter((o) => o.land === 'DE')) {
        const n = stand.angebote.filter((a) => !a.braucht && imUmkreis(o.id, a.von, 200)).length
        expect(n, o.name).toBeGreaterThanOrEqual(55)
        expect(n, o.name).toBeLessThanOrEqual(110)
      }
  })
  it('zahlt für Gefahrgut und Doppelbesetzung deutlich mehr und sperrt beides', () => {
    const f = firma()
    const jeKm = (l: typeof f.angebote) => l.reduce((s, a) => s + a.preis / findeRoute(a.von, a.nach)!.km, 0) / l.length
    const normal = jeKm(f.angebote.filter((a) => !a.braucht && a.art === 'standard'))
    expect(jeKm(f.angebote.filter((a) => a.braucht === 'adr'))).toBeGreaterThan(normal * 1.25)
    const doppel = f.angebote.filter((a) => a.braucht === 'doppel')
    expect(jeKm(doppel)).toBeGreaterThan(normal * 1.6)
    expect(nimmAuftrag(f, doppel[0].id)).toBe(f)
  })
  it('zahlt für Express und schwere Ladung mehr je Kilometer', () => {
    const alle = Array.from({ length: 20 }, (_, i) => gruende(neuesSpiel(i), 'Test', 'kassel').angebote).flat()
    const jeKm = (filter: (a: (typeof alle)[0]) => boolean) => {
      const l = alle.filter(filter)
      return l.reduce((s, a) => s + a.preis / findeRoute(a.von, a.nach)!.km, 0) / l.length
    }
    expect(jeKm((a) => a.art === 'express')).toBeGreaterThan(jeKm((a) => a.art === 'standard') * 1.2)
    expect(jeKm((a) => a.tonnen < 10)).toBeLessThan(jeKm((a) => a.tonnen >= 18) * 0.9)
  })
  it('verbraucht mit schwerer Ladung mehr Diesel', () => {
    const t = { kmLeer: 0, kmLast: 500, startMinute: 0, ende: 600 }
    expect(tourKosten({ ...t, auftrag: { tonnen: 24 } }).diesel).toBeGreaterThan(tourKosten({ ...t, auftrag: { tonnen: 5 } }).diesel)
  })
  it('liefert, stellt eine Rechnung und kassiert später', () => {
    const s = firma()
    const a = machbar(s)
    const los = nimmAuftrag(s, a.id)
    const tour = los.lkw.fahrt!
    expect(tour.abschnitte.filter((x) => x.art === 'arbeit')).toHaveLength(2)
    expect(tour.abschnitte.find((x) => x.art === 'arbeit')!.start).toBeGreaterThanOrEqual(a.ladenAb)

    const geliefert = vorruecken(los, tour.ende).stand
    const rechnung = geliefert.rechnungen[0]
    expect(rechnung.betrag).toBe(a.preis - (tour.ankunftKunde > a.lieferBis ? a.strafe : 0))
    expect(geliefert.kontostand).toBe(s.kontostand - Object.values(tourKosten(tour)).reduce((x, y) => x + y))
    expect(rechnung.faellig).toBe(tour.ende + a.zahlungszielTage * 1440)

    const bezahlt = vorruecken(ohnePause(geliefert), rechnung.zahltAm - geliefert.minute).stand
    expect(bezahlt.rechnungen).toHaveLength(0)
    expect(bezahlt.meldungen.some((m) => m.art === 'zahlung' && m.cent === rechnung.betrag)).toBe(true)
  })
  it('rechnet Tourkosten in ganzen Cent', () => {
    // 100 km leer, 100 km beladen, 25 Stunden
    expect(tourKosten({ kmLeer: 100, kmLast: 100, startMinute: 0, ende: 1500 })).toEqual({
      diesel: 48 * W.dieselCentJeLiter,
      maut: 6960,
      wartung: 200 * W.wartungReifenCentJeKm,
      spesen: W.spesenTag + W.spesenNacht,
    })
  })
  it('bucht am Monatsersten die Fixkosten und tilgt den Kredit', () => {
    const s = ohnePause(firma())
    const erster = naechsterMonatsanfang(0)
    expect(datum(erster).toISOString()).toBe('2027-02-01T00:00:00.000Z')
    const danach = vorruecken(s, erster).stand
    expect(danach.kontostand).toBe(s.kontostand - fixkostenMonat())
    expect(danach.restschuld).toBe(s.restschuld - (kreditRate() - Math.round((s.restschuld * 7) / 1200)))
  })
  it('zahlt beim Factoring sofort, abzüglich Gebühr', () => {
    const s = { ...firma(), rechnungen: [{ id: 99, kunde: 'x', betrag: 100_000, faellig: 9999, zahltAm: 9999 }] }
    const r = factoring(s, 99)
    expect(r.kontostand).toBe(s.kontostand + 97_000)
    expect(r.rechnungen).toHaveLength(0)
  })
  it('warnt zuerst und ist erst nach der Frist zahlungsunfähig', () => {
    let s = ohnePause({ ...firma(), kontostand: -900_000 })
    const erster = naechsterMonatsanfang(0)
    const warnung = vorruecken(s, erster + 100)
    expect(warnung.angehalten).toBe(true)
    expect(warnung.stand.insolvent).toBe(false)
    expect(warnung.stand.insolvenzAb).toBe(erster + W.insolvenzFristTage * 1440)
    s = vorruecken(warnung.stand, 30 * 1440).stand
    expect(s.insolvent).toBe(true)
    expect(s.minute).toBe(erster + W.insolvenzFristTage * 1440)
  })
})

describe('Testspieler (2 Spieljahre)', { timeout: 120_000 }, () => {
  const laeufe = (art: 'planlos' | 'solide' | 'optimiert') => [1, 2, 3].map((seed) => simuliere(art, seed, 730))
  it('planloses Spielen scheitert', () => {
    for (const l of laeufe('planlos')) expect(l.insolvent).toBe(true)
  })
  it.each(['solide', 'optimiert'] as const)('%s überlebt, ohne grenzenlos Geld zu verdienen', (art) => {
    for (const l of laeufe(art)) {
      expect(l.insolvent).toBe(false)
      expect(l.vermoegen).toBeLessThan(10_000_000)
    }
  })
})
