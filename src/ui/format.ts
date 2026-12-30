import { datum } from '../sim/spiel'

const d = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
const u = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
const zahl = new Intl.NumberFormat('de-DE')

export const tag = (minute: number) => d.format(datum(minute))
export const uhr = (minute: number) => u.format(datum(minute))
const euroZahl = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
export const euro = (cent: number) => euroZahl.format(cent / 100 + 0) // + 0 macht aus „-0“ eine „0“
export const km = (n: number) => `${zahl.format(n)} km`
export function dauer(minuten: number): string {
  const m = Math.max(0, Math.ceil(minuten))
  const t = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60)
  return [t ? `${t} T` : '', h || t ? `${h} h` : '', `${m % 60} min`].filter(Boolean).join(' ')
}
