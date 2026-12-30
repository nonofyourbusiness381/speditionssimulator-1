import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { gruende, leerfahrt, neuesSpiel, nimmAuftrag, vorruecken } from '../src/sim/spiel'
import { laden, speichern } from '../src/storage/db'
import { VERSION, auspacken, verpacken } from '../src/storage/format'

const firma = () => gruende(neuesSpiel(42), 'Test', 'koeln')
const beispiel = () => vorruecken(leerfahrt(firma(), 'muenchen'), 100).stand

describe('Speichern und Laden', () => {
  it('stellt einen Stand über die Datenbank unverändert her', async () => {
    expect(await laden()).toBeNull()
    await speichern(neuesSpiel(1))
    await speichern(beispiel())
    expect(await laden()).toEqual(beispiel()) // nur der letzte Stand bleibt
  })
  it('stellt auch eine laufende Auftragstour wieder her', () => {
    const f = firma()
    const s = f.angebote.map((a) => nimmAuftrag(f, a.id)).find((x) => x.lkw.fahrt)!
    expect(auspacken(JSON.parse(JSON.stringify(verpacken(s))))).toEqual(s)
  })
  it('übernimmt Tour und Folgetour aus Version 6 als Halte', () => {
    const f = firma()
    const [a, b] = f.angebote.filter((x) => !x.braucht)
    const alt = { ...verpacken(f), version: 6, stand: { ...f, lkw: { ort: 'koeln', konto: f.lkw.konto, freiSeit: 0, fahrt: { von: 'koeln', nach: a.nach, startMinute: 0, auftrag: a }, folge: [b] } } }
    const neu = auspacken(JSON.parse(JSON.stringify(alt)))
    expect(neu.lkw.auftraege.map((x) => x.id)).toEqual([a.id, b.id])
    expect(neu.lkw.halte.map((h) => h.art)).toEqual(['laden', 'entladen', 'laden', 'entladen'])
    expect(neu.lkw.fahrt?.nach).toBe(a.von)
  })
  it('füllt den Markt eines älteren Stands sofort auf', () => {
    const s = beispiel()
    const alt = { ...verpacken(s), version: 4, stand: { ...s, angebote: s.angebote.slice(0, 8) } }
    expect(auspacken(JSON.parse(JSON.stringify(alt))).angebote.length).toBeGreaterThan(200)
  })
  it('beginnt Stände der Probephase mit der Gründung', () => {
    const alt = { ...verpacken(beispiel()), version: 2, stand: { seed: 7, minute: 500 } }
    expect(auspacken(alt)).toEqual(neuesSpiel(7))
  })
  it('übersteht den Umweg über eine Sicherungsdatei', () => {
    expect(auspacken(JSON.parse(JSON.stringify(verpacken(beispiel()))))).toEqual(beispiel())
  })
  it.each([
    ['fremd', { hallo: 1 }],
    ['zuNeu', { ...verpacken(beispiel()), version: VERSION + 1 }],
    ['beschaedigt', { ...verpacken(beispiel()), stand: { ...beispiel(), lkw: { ...beispiel().lkw, ort: 'atlantis' } } }],
    ['beschaedigt', { ...verpacken(beispiel()), stand: { ...beispiel(), kontostand: 1.5 } }],
  ])('lehnt ungültige Daten ab (%s)', (grund, daten) => {
    expect(() => auspacken(daten)).toThrow(grund)
  })
})
