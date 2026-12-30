// Bericht: npm run testspieler
import { it } from 'vitest'
import { simuliere, type Strategie } from '../src/sim/testspieler'

it('Bericht: 2 Spieljahre, je 10 Durchläufe', () => {
  const euro = (c: number) => `${Math.round(c / 100).toLocaleString('de-DE')} €`
  for (const strategie of ['planlos', 'solide', 'optimiert'] as Strategie[]) {
    const l = Array.from({ length: 10 }, (_, i) => simuliere(strategie, i + 1, 730))
    const mittel = (f: (x: (typeof l)[0]) => number) => l.reduce((a, x) => a + f(x), 0) / l.length
    const pleite = l.filter((x) => x.insolvent)
    console.log(
      `${strategie.padEnd(10)} pleite ${pleite.length}/10` +
        (pleite.length ? ` (nach ${Math.round(pleite.reduce((a, x) => a + x.tage, 0) / pleite.length)} Tagen)` : '') +
        ` | Vermögen Ø ${euro(mittel((x) => x.vermoegen))} | Leerkm ${Math.round(mittel((x) => (100 * x.stand.buch.kmLeer) / (x.stand.buch.kmLeer + x.stand.buch.kmLast)))} %` +
        ` | km/Monat ${Math.round(mittel((x) => (x.stand.buch.kmLeer + x.stand.buch.kmLast) / (x.tage / 30.4))).toLocaleString('de-DE')}` +
        ` | Touren/Monat ${mittel((x) => x.stand.buch.touren / (x.tage / 30.4)).toFixed(1)}`,
    )
  }
}, 120_000)
