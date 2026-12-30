import { describe, expect, it } from 'vitest'
import { neuesKonto, planeFahrt, ruhen, wocheVon } from '../src/sim/lenkzeiten'

const h = (n: number) => n * 60
const kurz = (min: number, konto = neuesKonto()) => planeFahrt(konto, 0, min).abschnitte.map((a) => `${a.art} ${a.dauer}`)

describe('Lenk- und Ruhezeiten', () => {
  it('braucht bis 4,5 Stunden keine Pause', () => {
    expect(kurz(270)).toEqual(['fahren 270'])
  })
  it('legt nach 4,5 Stunden 45 Minuten Pause ein', () => {
    expect(kurz(271)).toEqual(['fahren 270', 'pause 45', 'fahren 1'])
  })
  it('nutzt den 10-Stunden-Tag, wenn damit das Ziel erreicht wird', () => {
    expect(kurz(h(10))).toEqual(['fahren 270', 'pause 45', 'fahren 270', 'pause 45', 'fahren 60'])
  })
  it('macht sonst nach 9 Stunden Tagesruhe', () => {
    expect(kurz(h(11))).toEqual(['fahren 270', 'pause 45', 'fahren 270', 'tagesruhe 660', 'fahren 120'])
  })
  it('erlaubt höchstens zwei 10-Stunden-Tage je Woche', () => {
    let konto = neuesKonto()
    let zeit = 0
    for (let tag = 0; tag < 2; tag++) {
      const p = planeFahrt(konto, zeit, h(10))
      konto = ruhen(p.konto, p.ende, p.ende + h(11))
      zeit = p.ende + h(11)
    }
    expect(konto.verlaengerungen).toBe(2)
    expect(planeFahrt(konto, zeit, h(10)).abschnitte.some((a) => a.art === 'tagesruhe')).toBe(true)
  })
  it('hält auf langen Strecken alle Grenzen ein', () => {
    const { abschnitte } = planeFahrt(neuesKonto(), 0, h(200))
    let block = 0, tag = 0
    const jeWoche: number[] = []
    let letzteWochenruhe = 0
    for (const a of abschnitte) {
      if (a.art === 'fahren') {
        block += a.dauer
        tag += a.dauer
        const w = wocheVon(a.start)
        jeWoche[w] = (jeWoche[w] ?? 0) + a.dauer
        expect(a.start + a.dauer - letzteWochenruhe).toBeLessThanOrEqual(6 * 1440)
      } else {
        block = 0
        if (a.art !== 'pause') tag = 0
        if (a.art === 'wochenruhe') letzteWochenruhe = a.start + a.dauer
      }
      expect(block).toBeLessThanOrEqual(270)
      expect(tag).toBeLessThanOrEqual(600)
    }
    jeWoche.forEach((min, i) => {
      expect(min).toBeLessThanOrEqual(h(56))
      expect(min + (jeWoche[i - 1] ?? 0)).toBeLessThanOrEqual(h(90))
    })
    expect(abschnitte.filter((a) => a.art === 'fahren').reduce((s, a) => s + a.dauer, 0)).toBe(h(200))
  })
  it('wertet lange Standzeiten als Ruhe', () => {
    const p = planeFahrt(neuesKonto(), 0, h(8))
    expect(ruhen(p.konto, p.ende, p.ende + 45).blockLenk).toBe(0)
    expect(ruhen(p.konto, p.ende, p.ende + 45).tagLenk).toBe(h(8))
    expect(ruhen(p.konto, p.ende, p.ende + h(11)).tagLenk).toBe(0)
  })
})
