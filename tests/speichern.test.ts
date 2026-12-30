import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { neuesSpiel, starteFahrt, vorruecken } from '../src/sim/spiel'
import { laden, speichern } from '../src/storage/db'
import { VERSION, auspacken, verpacken } from '../src/storage/format'

const beispiel = () => vorruecken(starteFahrt(neuesSpiel(42), 'koeln', 'wien'), 100).stand

describe('Speichern und Laden', () => {
  it('stellt einen Stand über die Datenbank unverändert her', async () => {
    expect(await laden()).toBeNull()
    await speichern(neuesSpiel(1))
    await speichern(beispiel())
    expect(await laden()).toEqual(beispiel()) // nur der letzte Stand bleibt
  })
  it('hebt einen Spielstand aus Version 1 an', () => {
    const alt = { ...verpacken(beispiel()), version: 1, stand: { ...beispiel(), lkw: { ort: 'koeln', fahrt: { von: 'koeln', nach: 'wien', startMinute: 0 } } } }
    expect(auspacken(alt)).toEqual(beispiel())
  })
  it('übersteht den Umweg über eine Sicherungsdatei', () => {
    expect(auspacken(JSON.parse(JSON.stringify(verpacken(beispiel()))))).toEqual(beispiel())
  })
  it.each([
    ['fremd', { hallo: 1 }],
    ['zuNeu', { ...verpacken(beispiel()), version: VERSION + 1 }],
    ['beschaedigt', { ...verpacken(beispiel()), stand: { ...beispiel(), lkw: { ort: 'atlantis' } } }],
    ['beschaedigt', { ...verpacken(beispiel()), stand: { ...beispiel(), minute: -5 } }],
  ])('lehnt ungültige Daten ab (%s)', (grund, daten) => {
    expect(() => auspacken(daten)).toThrow(grund)
  })
})
