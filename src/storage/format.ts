import W from '../data/wirtschaft.json'
import { neuesKonto, type Lenkkonto } from '../sim/lenkzeiten'
import { fuelleMarkt } from '../sim/markt'
import { gibtOrt } from '../sim/netz'
import { neuesSpiel } from '../sim/spiel'
import { baueFahrt } from '../sim/tour'
import type { Auftrag, Fahrt, Halt, Meldung, Rechnung, Spielstand } from '../sim/typen'

export const VERSION = 7
const KENNUNG = 'speditionssimulator'

export interface Speicherdatei { format: typeof KENNUNG; version: number; gespeichertAm: string; stand: Spielstand }

export function verpacken(stand: Spielstand, jetzt = new Date()): Speicherdatei {
  return { format: KENNUNG, version: VERSION, gespeichertAm: jetzt.toISOString(), stand }
}

// MIGRATIONEN[n] hebt einen Spielstand von Version n auf n+1.
// Bei jeder Änderung am Aufbau: VERSION erhöhen und hier einen Schritt ergänzen.
const MIGRATIONEN: Record<number, (stand: any) => any> = {
  // 1 → 2: Lenkzeitkonto ergänzt
  1: (s) => s,
  // 2 → 3: Firma und Geld. Stände der Probephase hatten beides nicht und beginnen mit der Gründung.
  2: (s) => neuesSpiel(Number(s?.seed) || 1),
  // 3 → 4: Auftragsarten. Vorhandene Aufträge gelten als Standardfracht.
  3: (s) => {
    const mitArt = (a: any) => a && { ...a, art: 'standard' }
    const fahrt = s?.lkw?.fahrt
    return {
      ...s,
      angebote: Array.isArray(s?.angebote) ? s.angebote.map(mitArt) : s?.angebote,
      lkw: { ...s?.lkw, fahrt: fahrt && { ...fahrt, auftrag: fahrt.auftrag && mitArt(fahrt.auftrag) } },
    }
  },
  // 4 → 5: Frachtgut und Bedarf. Angebote werden neu erzeugt, eine laufende Tour war Stückgut.
  4: (s) => {
    const fahrt = s?.lkw?.fahrt
    const auftrag = fahrt?.auftrag && { ...fahrt.auftrag, gut: 'stueckgut', braucht: null }
    return { ...s, angebote: [], lkw: { ...s?.lkw, fahrt: fahrt && { ...fahrt, auftrag } } }
  },
  // 5 → 6: Folgetouren.
  5: (s) => ({ ...s, angebote: [], lkw: { ...s?.lkw, folge: [] } }),
  // 6 → 7: Aus Tour und Folgetouren werden Halte. Die laufende Fahrt beginnt neu am ersten Halt.
  6: (s) => {
    const { fahrt, folge, ...lkw } = s?.lkw ?? {}
    const auftraege = [...(fahrt?.auftrag ? [fahrt.auftrag] : []), ...(folge ?? [])].map((a: any) => ({ ...a, lieferAb: a.ladenAb }))
    const halte = auftraege.flatMap((a: any) => [{ art: 'laden', auftrag: a.id, ort: a.von }, { art: 'entladen', auftrag: a.id, ort: a.nach }])
    if (fahrt && !fahrt.auftrag) halte.unshift({ art: 'fahrt', auftrag: null, ort: fahrt.nach })
    const reise = fahrt && { seit: fahrt.startMinute, diesel: 0, maut: 0, wartung: 0, spesen: 0, preis: 0, strafe: 0, standgeld: 0, nach: fahrt.nach }
    return {
      ...s,
      angebote: [],
      letzteNachkalkulation: null,
      lkw: { ...lkw, halte, auftraege, reise: reise ?? null, fahrt: fahrt ? { startMinute: fahrt.startMinute, von: fahrt.von, stoerungen: [], gemeldet: 0 } : null },
    }
  },
}

export class SpeicherFehler extends Error {
  constructor(public grund: 'fremd' | 'zuNeu' | 'beschaedigt') {
    super(grund)
  }
}

function pruefe(bedingung: unknown): asserts bedingung {
  if (!bedingung) throw new SpeicherFehler('beschaedigt')
}
const ganz = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0
const geld = (n: unknown) => Number.isSafeInteger(n)
const zahlen = (o: any, muster: object) => o && Object.keys(muster).every((n) => geld(o[n]))

const istAuftrag = (a: any): a is Auftrag =>
  a && ['standard', 'termin', 'express'].includes(a.art) && gibtOrt(a.von) && gibtOrt(a.nach) && a.gut in W.frachtgut && [null, 'adr', 'kuehl', 'doppel'].includes(a.braucht) && typeof a.kunde === 'string' &&
  [a.id, a.tonnen, a.paletten, a.preis, a.ladenAb, a.ladenBis, a.lieferAb, a.lieferBis, a.zahlungszielTage, a.strafe].every(ganz)
const istHalt = (h: any, auftraege: Auftrag[]): h is Halt =>
  h && gibtOrt(h.ort) && (h.art === 'fahrt' ? h.auftrag === null : ['laden', 'entladen'].includes(h.art) && auftraege.some((a) => a.id === h.auftrag))
const istStoerung = (x: any) => x && ['stau', 'panne', 'rampe'].includes(x.art) && ganz(x.minuten)
const istRechnung = (r: any): r is Rechnung =>
  r && typeof r.kunde === 'string' && [r.id, r.betrag, r.faellig, r.zahltAm].every(ganz)

/** Prüft fremde Daten (Datei oder Datenbank) und liefert einen gültigen Spielstand. */
export function auspacken(daten: unknown): Spielstand {
  const d = daten as Speicherdatei
  if (!d || d.format !== KENNUNG || !ganz(d.version) || d.version < 1) throw new SpeicherFehler('fremd')
  if (d.version > VERSION) throw new SpeicherFehler('zuNeu')
  let s: any = d.stand
  for (let v = d.version; v < VERSION; v++) s = MIGRATIONEN[v](s)

  pruefe(s && [s.seed, s.zufall, s.minute, s.naechsteNummer].every(ganz))
  pruefe(s.firma && typeof s.firma.name === 'string' && gibtOrt(s.firma.sitz))
  pruefe(geld(s.kontostand) && ganz(s.restschuld) && (s.insolvenzAb === null || ganz(s.insolvenzAb)))
  pruefe(Array.isArray(s.angebote) && s.angebote.every(istAuftrag))
  pruefe(Array.isArray(s.rechnungen) && s.rechnungen.every(istRechnung))
  pruefe(Array.isArray(s.meldungen) && s.meldungen.every((m: Meldung) => m && ganz(m.minute) && typeof m.art === 'string'))
  pruefe(zahlen(s.buch, neuesSpiel(0).buch))
  pruefe(s.lkw && gibtOrt(s.lkw.ort) && ganz(s.lkw.freiSeit) && zahlen(s.lkw.konto, neuesKonto()))

  const { auftraege, halte } = s.lkw
  pruefe(Array.isArray(auftraege) && auftraege.every(istAuftrag))
  pruefe(Array.isArray(halte) && halte.every((h: unknown) => istHalt(h, auftraege)))
  pruefe(!s.lkw.fahrt || (halte.length && s.lkw.reise))

  // Eine laufende Strecke wird neu berechnet, falls sich das Straßennetz geändert hat.
  let fahrt: Fahrt | null = null
  if (s.lkw.fahrt) {
    const { von, startMinute, stoerungen, gemeldet } = s.lkw.fahrt
    pruefe(ganz(startMinute) && ganz(gemeldet) && Array.isArray(stoerungen) && stoerungen.every(istStoerung))
    const zuLaden = new Set(halte.filter((h: Halt) => h.art === 'laden').map((h: Halt) => h.auftrag))
    const tonnen = auftraege.reduce((t: number, a: Auftrag) => t + (zuLaden.has(a.id) ? 0 : a.tonnen), 0)
    const a = auftraege.find((x: Auftrag) => x.id === halte[0].auftrag) ?? null
    fahrt = baueFahrt(s.lkw.konto as Lenkkonto, startMinute, von, halte[0], a, tonnen, stoerungen)
    pruefe(fahrt)
    fahrt.gemeldet = gemeldet
  }
  const stand: Spielstand = {
    ...(s as Spielstand),
    insolvent: s.insolvent === true,
    lkw: { ort: s.lkw.ort, fahrt, halte, auftraege, reise: s.lkw.reise ?? null, konto: s.lkw.konto, freiSeit: s.lkw.freiSeit },
    letzteNachkalkulation: s.letzteNachkalkulation ?? null,
    einstellungen: {
      pauseBeiAnkunft: s.einstellungen?.pauseBeiAnkunft !== false,
      pauseBeiStoerung: s.einstellungen?.pauseBeiStoerung !== false,
    },
  }
  // Ältere Stände sofort mit neuen Angeboten füllen, nicht erst beim nächsten Stundenwechsel.
  return d.version < 7 && stand.firma.name ? fuelleMarkt(stand) : stand
}
