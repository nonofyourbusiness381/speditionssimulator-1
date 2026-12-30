import { describe, expect, it } from 'vitest'
import { KANTEN, ORTE, findeRoute } from '../src/sim/netz'
import { datum, lkwPosition, naechstesEreignis, neuesSpiel, starteFahrt, vorruecken } from '../src/sim/spiel'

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

describe('Fahrt und Uhr', () => {
  const start = () => starteFahrt(neuesSpiel(1), 'hamburg', 'muenchen')

  it('beginnt am Montag, 04.01.2027, 6 Uhr', () => {
    expect(datum(0).toISOString()).toBe('2027-01-04T06:00:00.000Z')
    expect(datum(0).getUTCDay()).toBe(1)
  })
  it('kommt genau zur berechneten Zeit an und hält die Uhr an', () => {
    const s = start()
    const ankunft = naechstesEreignis(s)!
    expect(vorruecken(s, ankunft - 1).stand.lkw.fahrt).not.toBeNull()
    const r = vorruecken(s, ankunft + 500)
    expect(r.angehalten).toBe(true)
    expect(r.stand.minute).toBe(ankunft)
    expect(r.stand.lkw).toMatchObject({ ort: 'muenchen', fahrt: null, freiSeit: ankunft })
    expect(r.stand.lkw.konto.tagLenk).toBeGreaterThan(0)
    expect(r.stand.meldungen[0]).toEqual({ minute: ankunft, art: 'ankunft', nach: 'muenchen' })
  })
  it('läuft ohne Pause-Einstellung weiter', () => {
    const s = { ...start(), einstellungen: { pauseBeiAnkunft: false } }
    const r = vorruecken(s, 5000)
    expect(r.angehalten).toBe(false)
    expect(r.stand.minute).toBe(5000)
    expect(r.stand.lkw.ort).toBe('muenchen')
  })
  it('liefert unabhängig von der Schrittweite dasselbe Ergebnis', () => {
    let a = start()
    for (let i = 0; i < 2000; i++) {
      const r = vorruecken({ ...a, einstellungen: { pauseBeiAnkunft: false } }, 1)
      a = r.stand
    }
    const b = vorruecken({ ...start(), einstellungen: { pauseBeiAnkunft: false } }, 2000).stand
    expect(a).toEqual(b)
  })
  it('bewegt den LKW vom Start zum Ziel', () => {
    const s = start()
    const anfang = lkwPosition(s).pos
    const ende = lkwPosition(s, naechstesEreignis(s)!).pos
    expect(anfang[1]).toBeGreaterThan(53)
    expect(ende[1]).toBeLessThan(48.5)
  })
  it('steht während der Pause still und kommt entsprechend später an', () => {
    const s = start()
    const fahrt = s.lkw.fahrt!
    const pause = fahrt.abschnitte.find((a) => a.art === 'pause')!
    expect(lkwPosition(s, pause.start).pos).toEqual(lkwPosition(s, pause.start + pause.dauer).pos)
    expect(fahrt.ende - fahrt.startMinute).toBeGreaterThan(fahrt.minuten)
  })
  it('nimmt während einer Fahrt keine zweite an', () => {
    const s = start()
    expect(starteFahrt(s, 'berlin', 'paris')).toBe(s)
  })
})
