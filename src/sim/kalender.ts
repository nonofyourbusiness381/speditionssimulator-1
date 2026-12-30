/** Kalender: Datum zur Spielminute, Feiertage und Sonntagsfahrverbot (§ 30 Abs. 3 StVO, 0 bis 22 Uhr). */
import spielwerte from '../data/spielwerte.json'

const BEGINN = Date.parse(spielwerte.startzeit.wert)
const SEIT_MITTERNACHT = new Date(BEGINN).getUTCHours() * 60
const VERBOT_ENDE = 22 * 60

/** Kalenderzeit zur Spielminute. Immer in UTC rechnen, damit das Ergebnis überall gleich ist. */
export const datum = (minute: number) => new Date(BEGINN + Math.floor(minute) * 60_000)

/** Ostersonntag (Gauß/Butcher) als Zeitstempel. */
function ostern(jahr: number) {
  const a = jahr % 19, b = Math.floor(jahr / 100), c = jahr % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return Date.UTC(jahr, Math.floor(n / 31) - 1, (n % 31) + 1)
}

/** Nur bundesweite Feiertage. */
export function istFeiertag(d: Date): boolean {
  const tagMonat = `${d.getUTCDate()}.${d.getUTCMonth() + 1}`
  if (['1.1', '1.5', '3.10', '25.12', '26.12'].includes(tagMonat)) return true
  const abstand = Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - ostern(d.getUTCFullYear())) / 86_400_000)
  return [-2, 1, 39, 50].includes(abstand)
}

const tagNummer = (minute: number) => Math.floor((minute + SEIT_MITTERNACHT) / 1440)
const tagBeginn = (nummer: number) => nummer * 1440 - SEIT_MITTERNACHT
const gemerkt = new Map<number, boolean>()
function istVerbotstag(nummer: number) {
  let x = gemerkt.get(nummer)
  if (x === undefined) {
    const d = datum(tagBeginn(nummer) + 720)
    gemerkt.set(nummer, (x = d.getUTCDay() === 0 || istFeiertag(d)))
  }
  return x
}
export const istRuhetag = (minute: number) => istVerbotstag(tagNummer(minute))

/** Ende des laufenden Fahrverbots, sonst null. */
export function verbotBis(minute: number): number | null {
  const n = tagNummer(minute)
  const ende = tagBeginn(n) + VERBOT_ENDE
  return istVerbotstag(n) && minute < ende ? ende : null
}

/** Beginn des nächsten Fahrverbots nach `minute`. */
export function naechstesVerbot(minute: number): number {
  let n = tagNummer(minute) + 1
  while (!istVerbotstag(n)) n++
  return tagBeginn(n)
}
