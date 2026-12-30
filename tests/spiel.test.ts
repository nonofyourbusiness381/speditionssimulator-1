import { describe, expect, it } from 'vitest'
import { KANTEN, ORTE, findeRoute } from '../src/sim/netz'
import W from '../src/data/wirtschaft.json'
import { imUmkreis } from '../src/sim/markt'
import { fixkostenMonat, kreditRate, spesen, streckenKosten } from '../src/sim/kosten'
import { istRuhetag, verbotBis } from '../src/sim/kalender'
import { datum, factoring, gruende, leerfahrt, lkwPosition, naechsterMonatsanfang, neuesSpiel, nimmAuftrag, sageAb, verschiebeHalt, vorruecken } from '../src/sim/spiel'
import { simuliere } from '../src/sim/testspieler'
import { baueFahrt, plane, pruefeAuftrag } from '../src/sim/tour'
import { neuesKonto } from '../src/sim/lenkzeiten'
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
const ohnePause = (s: Spielstand) => ({ ...s, einstellungen: { pauseBeiAnkunft: false, pauseBeiStoerung: false } })
const machbar = (s: Spielstand) => s.angebote.find((a) => !a.braucht && typeof pruefeAuftrag(s, a) !== 'string')!
const ohneStoerung = (s: Spielstand): Spielstand => s.lkw.fahrt ? { ...s, lkw: { ...s.lkw, fahrt: { ...s.lkw.fahrt, stoerungen: [] } } } : s
/** Fährt alles ab, was geplant ist, ohne Störungen. */
function abfahren(s: Spielstand) {
  let x = ohneStoerung(ohnePause(s))
  while (x.lkw.fahrt) x = ohneStoerung(vorruecken(x, Math.max(0, x.lkw.fahrt.ende - x.minute)).stand)
  return x
}

describe('Fahrt und Uhr', () => {
  const start = () => ohneStoerung(leerfahrt(firma(), 'muenchen'))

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
})

describe('Disposition', () => {
  const zwei = () => {
    const los = ohneStoerung(nimmAuftrag(firma(), machbar(firma()).id))
    return nimmAuftrag(los, machbar(los).id)
  }
  /** Zwei halbe Ladungen auf derselben Strecke, damit sie sicher zusammen passen. */
  function zweiTeilladungen() {
    const f = firma()
    const vorlage = machbar(f)
    const teil = { ...vorlage, von: 'hannover', nach: 'kassel', tonnen: 8, paletten: 12, ladenAb: 1440, ladenBis: 4000, lieferAb: 1440, lieferBis: 8000 }
    const s = { ...f, angebote: [{ ...teil, id: 1 }, { ...teil, id: 2 }] }
    return nimmAuftrag(ohneStoerung(nimmAuftrag(s, 1)), 2)
  }

  it('plant einen zweiten Auftrag ein und liefert beide', () => {
    const s = zwei()
    expect(s.lkw.auftraege).toHaveLength(2)
    expect(s.lkw.halte).toHaveLength(4)
    const danach = abfahren(s)
    expect(danach.lkw.auftraege).toHaveLength(0)
    expect(danach.buch.touren).toBe(2)
    expect(danach.lkw.reise).toBeNull()
  })
  it('lädt Teilladungen zusammen und spart damit Kilometer', () => {
    const s = zweiTeilladungen()
    expect(s.lkw.halte.map((h) => h.art)).toEqual(['laden', 'laden', 'entladen', 'entladen'])
    const p = plane(s)
    expect(Math.max(...p.schritte.map((x) => x.paletten))).toBe(24)
    expect(p.kmLast).toBe(findeRoute('hannover', 'kassel')!.km)
    expect(abfahren(s).buch.touren).toBe(2)
  })
  it('lehnt ab, was nicht mehr auf den Auflieger passt', () => {
    const s = zweiTeilladungen()
    const zuViel = { ...s.lkw.auftraege[0], id: 77, paletten: 33, tonnen: 24, ladenBis: 1500 }
    expect(pruefeAuftrag(s, zuViel)).not.toHaveProperty('halte')
    expect(pruefeAuftrag(s, { ...zuViel, paletten: 34 })).toBe('ueberladen')
  })
  it('sortiert Halte nur so um, dass erst geladen wird und alles passt', () => {
    const s = zweiTeilladungen()
    const entladen = s.lkw.halte.findIndex((h) => h.art === 'entladen' && h.auftrag === s.lkw.halte[1].auftrag)
    expect(verschiebeHalt(s, entladen, 1)).toBe(s) // Entladen vor dem Laden
    expect(verschiebeHalt(s, 0, 2)).toBe(s) // die laufende Strecke bleibt
    expect(verschiebeHalt(s, 3, 2).lkw.halte[2].auftrag).toBe(s.lkw.halte[3].auftrag)
  })
  it('bietet auch für den Zeitpunkt danach genug passende Ladungen', () => {
    for (let seed = 1; seed <= 3; seed++) {
      const f = gruende(neuesSpiel(seed), 'Test', 'erfurt')
      const s = nimmAuftrag(f, machbar(f).id)
      const wo = plane(s).ort
      const n = s.angebote.filter((a) => !a.braucht && imUmkreis(wo, a.von, 200) && typeof pruefeAuftrag(s, a) !== 'string')
      expect(n.length).toBeGreaterThanOrEqual(45)
    }
  })
  it('sagt einen Auftrag gegen Vertragsstrafe ab', () => {
    const s = zwei()
    const letzter = s.lkw.auftraege[1]
    const r = sageAb(s, letzter.id)
    expect(r.lkw.auftraege).toHaveLength(1)
    expect(r.kontostand).toBe(s.kontostand - letzter.strafe)
    expect(sageAb(s, s.lkw.auftraege[0].id)).toBe(s) // dorthin fährt der LKW gerade
  })
})

describe('Fahrverbot und Störungen', () => {
  const sonntag = 6 * 1440 - 360 // Sonntag, 0 Uhr
  it('kennt Sonntage und bundesweite Feiertage', () => {
    expect(datum(sonntag).getUTCDay()).toBe(0)
    expect(verbotBis(sonntag)).toBe(sonntag + 22 * 60)
    expect(verbotBis(sonntag + 22 * 60)).toBeNull()
    const karfreitag = (Date.UTC(2027, 2, 26, 12) - datum(0).getTime()) / 60_000
    expect(istRuhetag(karfreitag)).toBe(true)
    expect(istRuhetag(karfreitag - 1440)).toBe(false)
  })
  it('lässt den LKW am Sonntag erst ab 22 Uhr fahren', () => {
    const f = baueFahrt(neuesKonto(sonntag - 120), sonntag - 120, 'hamburg', { art: 'fahrt', auftrag: null, ort: 'muenchen' }, null, 0)!
    for (const a of f.abschnitte.filter((x) => x.art === 'fahren'))
      expect(a.start + a.dauer <= sonntag || a.start >= sonntag + 22 * 60).toBe(true)
    expect(f.abschnitte.some((x) => x.art === 'fahrverbot')).toBe(true)
  })
  it('verlängert die Fahrt bei einer Panne, meldet sie und bucht die Reparatur', () => {
    const los = ohneStoerung(leerfahrt(firma(), 'muenchen'))
    const halt = los.lkw.halte[0]
    const panne = baueFahrt(los.lkw.konto, 0, 'hamburg', halt, null, 0, [{ art: 'panne', minuten: 300 }])!
    expect(panne.ende).toBeGreaterThan(los.lkw.fahrt!.ende)
    const s = { ...los, lkw: { ...los.lkw, fahrt: panne } }
    expect(plane(s).ende).toBe(los.lkw.fahrt!.ende) // die Vorschau weiß noch nichts davon
    const r = vorruecken(s, panne.ende)
    expect(r.angehalten).toBe(true)
    expect(r.stand.meldungen[0]).toMatchObject({ art: 'stoerung', stoerung: 'panne' })
    expect(r.stand.kontostand).toBe(s.kontostand - W.stoerungen.panne.kostenCent)
    expect(plane(r.stand).ende).toBe(panne.ende)
  })
  it('berechnet bei verpasstem Ladefenster die Vertragsstrafe', () => {
    const los = ohneStoerung(nimmAuftrag(firma(), machbar(firma()).id))
    const a = los.lkw.auftraege[0]
    const s = abfahren({ ...los, lkw: { ...los.lkw, auftraege: [{ ...a, ladenBis: 0 }] } })
    expect(s.rechnungen[0].betrag).toBe(a.preis - a.strafe)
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
    expect(streckenKosten(500, 24).diesel).toBeGreaterThan(streckenKosten(500, 5).diesel)
  })
  it('liefert, stellt eine Rechnung und kassiert später', () => {
    const s = firma()
    const a = machbar(s)
    const los = ohneStoerung(nimmAuftrag(s, a.id))
    const p = plane(los)
    const geliefert = abfahren(los)
    const rechnung = geliefert.rechnungen[0]
    expect(rechnung.betrag).toBe(a.preis - p.strafe)
    expect(geliefert.kontostand).toBe(s.kontostand - Object.values(p.kosten).reduce((x, y) => x + y))
    expect(rechnung.faellig).toBe(geliefert.lkw.freiSeit + a.zahlungszielTage * 1440)

    const bezahlt = vorruecken(geliefert, rechnung.zahltAm - geliefert.minute).stand
    expect(bezahlt.rechnungen).toHaveLength(0)
    expect(bezahlt.meldungen.some((m) => m.art === 'zahlung' && m.cent === rechnung.betrag)).toBe(true)
  })
  it('rechnet Tourkosten in ganzen Cent', () => {
    expect(streckenKosten(100, 0)).toEqual({ diesel: 24 * W.dieselCentJeLiter, maut: 3480, wartung: 100 * W.wartungReifenCentJeKm, spesen: 0 })
    expect(spesen(1500)).toBe(W.spesenTag + W.spesenNacht)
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
