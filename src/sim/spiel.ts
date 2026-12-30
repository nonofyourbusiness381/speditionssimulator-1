import spielwerte from '../data/spielwerte.json'
import W from '../data/wirtschaft.json'
import { kreditRate, personalMonat, summe, tourKosten } from './kosten'
import { kontoBei, neuesKonto, ruhen, type Lenkkonto } from './lenkzeiten'
import { MARKT_TAKT, fuelleMarkt } from './markt'
import { KANTEN, etappenLinie, gibtOrt, ort, punktAuf } from './netz'
import { ausgeruht, baueTour, kalkuliere } from './tour'
import type { Buchhaltung, Meldung, Punkt, Spielstand, Tour } from './typen'
import { wuerfle } from './zufall'

const MAX_MELDUNGEN = 50
const leeresBuch = (): Buchhaltung => ({
  erloese: 0, diesel: 0, maut: 0, wartung: 0, spesen: 0, personal: 0, fahrzeug: 0, gemeinkosten: 0, zinsen: 0,
  touren: 0, kmLeer: 0, kmLast: 0,
})

/** Kalenderzeit zur Spielminute. Immer in UTC rechnen, damit das Ergebnis überall gleich ist. */
export const datum = (minute: number) => new Date(Date.parse(spielwerte.startzeit.wert) + Math.floor(minute) * 60_000)

/** Ohne Namen ist die Firma noch nicht gegründet (siehe `gruende`). */
export function neuesSpiel(seed: number): Spielstand {
  return {
    seed: seed >>> 0,
    zufall: seed >>> 0,
    minute: 0,
    firma: { name: '', sitz: spielwerte.startOrt.wert },
    kontostand: W.startGuthaben,
    restschuld: W.kredit,
    insolvenzAb: null,
    insolvent: false,
    lkw: { ort: spielwerte.startOrt.wert, fahrt: null, folge: [], konto: neuesKonto(), freiSeit: 0 },
    angebote: [],
    rechnungen: [],
    buch: leeresBuch(),
    letzteNachkalkulation: null,
    naechsteNummer: 1,
    meldungen: [],
    einstellungen: { pauseBeiAnkunft: true },
  }
}

export function gruende(s: Spielstand, name: string, sitz: string): Spielstand {
  if (s.firma.name || !name.trim() || !gibtOrt(sitz)) return s
  return fuelleMarkt({ ...s, firma: { name: name.trim().slice(0, 40), sitz }, lkw: { ...s.lkw, ort: sitz } })
}

const melde = (s: Spielstand, m: Meldung): Spielstand => ({ ...s, meldungen: [m, ...s.meldungen].slice(0, MAX_MELDUNGEN) })

function losfahren(s: Spielstand, tour: Tour): Spielstand {
  return melde(
    { ...s, lkw: { ort: s.lkw.ort, fahrt: tour, folge: s.lkw.folge, konto: ausgeruht(s), freiSeit: s.minute } },
    { minute: s.minute, art: 'abfahrt', von: tour.von, nach: tour.nach },
  )
}

const darfHandeln = (s: Spielstand) => !!s.firma.name && !s.insolvent && !s.lkw.fahrt

/** Steht der LKW, fährt er sofort los; sonst wird der Auftrag als Folgetour eingeplant. */
export function nimmAuftrag(s: Spielstand, id: number): Spielstand {
  const a = s.angebote.find((x) => x.id === id)
  if (!a || a.braucht || !s.firma.name || s.insolvent || s.lkw.folge.length >= W.maxFolgetouren) return s
  const { tour, zuSpaetZumLaden } = kalkuliere(s, a)
  if (zuSpaetZumLaden) return s
  const ohne = { ...s, angebote: s.angebote.filter((x) => x.id !== id) }
  const geplant = s.lkw.fahrt ? { ...ohne, lkw: { ...s.lkw, folge: [...s.lkw.folge, a] } } : losfahren(ohne, tour)
  return fuelleMarkt(geplant, false) // sofort Folgeladungen am neuen Ziel anbieten
}

/** Die letzte Folgetour wieder absagen. Der Kunde verlangt dafür die Vertragsstrafe. */
export function sageAb(s: Spielstand): Spielstand {
  const a = s.lkw.folge[s.lkw.folge.length - 1]
  if (!a || s.insolvent) return s
  const neu = {
    ...s,
    kontostand: s.kontostand - a.strafe,
    lkw: { ...s.lkw, folge: s.lkw.folge.slice(0, -1) },
    buch: { ...s.buch, erloese: s.buch.erloese - a.strafe },
  }
  return pruefeKonto(s, melde(neu, { minute: s.minute, art: 'absage', kunde: a.kunde, cent: a.strafe }))
}

/** Nach einer Tour geht es ohne Halt mit der nächsten geplanten weiter. */
function starteFolge(s: Spielstand): Spielstand {
  const [a, ...rest] = s.lkw.folge
  if (!a || s.lkw.fahrt) return s
  const tour = baueTour(s.lkw.konto, s.minute, s.lkw.ort, a.nach, a)!
  return losfahren({ ...s, lkw: { ...s.lkw, folge: rest } }, tour)
}

export function leerfahrt(s: Spielstand, nach: string): Spielstand {
  if (!darfHandeln(s)) return s
  const tour = baueTour(ausgeruht(s), s.minute, s.lkw.ort, nach, null)
  return tour ? fuelleMarkt(losfahren(s, tour), false) : s
}

/** Rechnung sofort zu Geld machen, gegen Gebühr. */
export function factoring(s: Spielstand, id: number): Spielstand {
  const r = s.rechnungen.find((x) => x.id === id)
  if (!r || s.insolvent) return s
  const gebuehr = Math.round((r.betrag * W.factoringProzent) / 100)
  return pruefeKonto(s, {
    ...s,
    kontostand: s.kontostand + r.betrag - gebuehr,
    rechnungen: s.rechnungen.filter((x) => x.id !== id),
    buch: { ...s.buch, zinsen: s.buch.zinsen + gebuehr },
  })
}

/** Warnt beim Rutschen ins Minus und startet bzw. beendet die Insolvenzfrist. */
function pruefeKonto(vorher: Spielstand, s: Spielstand): Spielstand {
  let neu = s
  if (vorher.kontostand >= 0 && s.kontostand < 0) neu = melde(neu, { minute: s.minute, art: 'konto', cent: s.kontostand })
  const ueberzogen = neu.kontostand < -W.kontokorrentLimit
  if (ueberzogen && neu.insolvenzAb === null) {
    neu = melde({ ...neu, insolvenzAb: neu.minute + W.insolvenzFristTage * 1440 }, { minute: neu.minute, art: 'konto', cent: neu.kontostand })
  } else if (!ueberzogen && neu.insolvenzAb !== null) neu = { ...neu, insolvenzAb: null }
  return neu
}

function beendeTour(s: Spielstand): Spielstand {
  const tour = s.lkw.fahrt!
  const k = tourKosten(tour)
  const a = tour.auftrag
  let neu: Spielstand = {
    ...s,
    lkw: { ort: tour.nach, fahrt: null, folge: s.lkw.folge, konto: tour.kontoEnde, freiSeit: tour.ende },
    kontostand: s.kontostand - summe(k),
    buch: {
      ...s.buch,
      diesel: s.buch.diesel + k.diesel,
      maut: s.buch.maut + k.maut,
      wartung: s.buch.wartung + k.wartung,
      spesen: s.buch.spesen + k.spesen,
      kmLeer: s.buch.kmLeer + tour.kmLeer,
      kmLast: s.buch.kmLast + tour.kmLast,
    },
  }
  if (!a) return pruefeKonto(s, melde(neu, { minute: s.minute, art: 'ankunft', nach: tour.nach }))

  const strafe = tour.ankunftKunde > a.lieferBis ? a.strafe : 0
  const betrag = a.preis - strafe
  const [spaet, z1] = wuerfle(neu.zufall)
  const [wieSpaet, z2] = wuerfle(z1)
  const faellig = s.minute + a.zahlungszielTage * 1440
  const verzug = spaet * 100 < W.verspaetetZahlerProzent ? (5 + Math.floor(wieSpaet * (W.verzugTageMax - 4))) * 1440 : 0
  neu = {
    ...neu,
    zufall: z2,
    rechnungen: [...neu.rechnungen, { id: a.id, kunde: a.kunde, betrag, faellig, zahltAm: faellig + verzug }],
    buch: { ...neu.buch, erloese: neu.buch.erloese + betrag, touren: neu.buch.touren + 1 },
    letzteNachkalkulation: { ...k, preis: a.preis, strafe, nach: a.nach },
  }
  return pruefeKonto(s, melde(neu, { minute: s.minute, art: 'geliefert', nach: a.nach, cent: betrag, strafe }))
}

function monatswechsel(s: Spielstand): Spielstand {
  const zins = Math.round((s.restschuld * W.kreditZinsProzent) / 1200)
  const tilgung = Math.min(s.restschuld, kreditRate() - zins)
  const rate = s.restschuld > 0 ? zins + tilgung : 0
  const dispo = s.kontostand < 0 ? Math.round((-s.kontostand * W.kontokorrentZinsProzent) / 1200) : 0
  const gesamt = personalMonat() + W.versicherungMonat + W.kfzSteuerMonat + W.gemeinkostenMonat + rate + dispo
  return pruefeKonto(
    s,
    melde(
      {
        ...s,
        kontostand: s.kontostand - gesamt,
        restschuld: s.restschuld - (rate ? tilgung : 0),
        buch: {
          ...s.buch,
          personal: s.buch.personal + personalMonat(),
          fahrzeug: s.buch.fahrzeug + W.versicherungMonat + W.kfzSteuerMonat,
          gemeinkosten: s.buch.gemeinkosten + W.gemeinkostenMonat,
          zinsen: s.buch.zinsen + (rate ? zins : 0) + dispo,
        },
      },
      { minute: s.minute, art: 'fixkosten', cent: gesamt },
    ),
  )
}

export function naechsterMonatsanfang(minute: number): number {
  const d = datum(minute)
  const erster = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
  return (erster - Date.parse(spielwerte.startzeit.wert)) / 60_000
}

const naechsterMarkt = (minute: number) => (Math.floor(minute / MARKT_TAKT) + 1) * MARKT_TAKT

interface Termin { minute: number; pausiert: boolean; tue: (s: Spielstand) => Spielstand }

function naechsterTermin(s: Spielstand): Termin | null {
  if (!s.firma.name || s.insolvent) return null
  const t: Termin[] = []
  if (s.lkw.fahrt) t.push({ minute: s.lkw.fahrt.ende, pausiert: s.einstellungen.pauseBeiAnkunft, tue: (x) => starteFolge(beendeTour(x)) })
  for (const r of s.rechnungen)
    t.push({
      minute: r.zahltAm,
      pausiert: false,
      tue: (x) =>
        pruefeKonto(x, melde(
          { ...x, kontostand: x.kontostand + r.betrag, rechnungen: x.rechnungen.filter((y) => y.id !== r.id) },
          { minute: x.minute, art: 'zahlung', kunde: r.kunde, cent: r.betrag },
        )),
    })
  t.push({ minute: naechsterMonatsanfang(s.minute), pausiert: false, tue: monatswechsel })
  t.push({ minute: naechsterMarkt(s.minute), pausiert: false, tue: fuelleMarkt })
  if (s.insolvenzAb !== null)
    t.push({
      minute: s.insolvenzAb,
      pausiert: true,
      tue: (x) => melde({ ...x, insolvent: true }, { minute: x.minute, art: 'insolvent' }),
    })
  return t.reduce((a, b) => (b.minute < a.minute ? b : a))
}

/** Ziel für „Vorspulen bis zum nächsten Ereignis“. */
export function naechstesEreignis(s: Spielstand): number | null {
  if (!s.firma.name || s.insolvent) return null
  if (s.lkw.fahrt) return s.lkw.fahrt.ende
  return naechsterMarkt(s.minute)
}

/**
 * Lässt die Zeit um ganze Minuten laufen und arbeitet alle Termine der Reihe nach ab.
 * `angehalten` ist true, wenn die Uhr wegen eines wichtigen Ereignisses stehen bleiben soll.
 */
export function vorruecken(s: Spielstand, minuten: number): { stand: Spielstand; angehalten: boolean } {
  const ziel = s.minute + Math.max(0, Math.floor(minuten))
  let stand = s
  for (;;) {
    const t = naechsterTermin(stand)
    if (!t || t.minute > ziel) break
    const vorher = stand
    stand = t.tue({ ...stand, minute: t.minute })
    const warnung = vorher.insolvenzAb === null && stand.insolvenzAb !== null
    const insMinus = vorher.kontostand >= 0 && stand.kontostand < 0
    if (t.pausiert || warnung || insMinus) return { stand, angehalten: true }
  }
  // Vor der Gründung und nach der Insolvenz steht die Welt still.
  if (!stand.firma.name || stand.insolvent) return { stand, angehalten: true }
  return { stand: { ...stand, minute: ziel }, angehalten: false }
}

export const abschnittBei = (f: Tour, minute: number) => f.abschnitte.find((a) => minute < a.start + a.dauer)

export function lenkkonto(s: Spielstand, minute = s.minute): Lenkkonto {
  const { konto, fahrt, freiSeit } = s.lkw
  return fahrt ? kontoBei(konto, fahrt.abschnitte, minute) : ruhen(konto, freiSeit, minute)
}

const istFaehrEtappe = (i: number) => (KANTEN[i].faehreKm ?? 0) > KANTEN[i].km

/** Aktuelle Position; `minute` darf Bruchteile haben (flüssige Anzeige). */
export function lkwPosition(s: Spielstand, minute = s.minute): { pos: Punkt; aufFaehre: boolean } {
  const fahrt = s.lkw.fahrt
  if (!fahrt) return { pos: ort(s.lkw.ort).pos, aufFaehre: false }
  // Nur Fahr- und Fährzeit bringen den LKW voran.
  let rest = 0
  for (const a of fahrt.abschnitte)
    if (a.art === 'fahren' || a.art === 'faehre') rest += Math.max(0, Math.min(a.dauer, minute - a.start))
  for (const e of fahrt.etappen) {
    if (rest <= e.minuten) {
      const t = e.minuten ? rest / e.minuten : 1
      return { pos: punktAuf(etappenLinie(e), t), aufFaehre: istFaehrEtappe(e.kante) }
    }
    rest -= e.minuten
  }
  return { pos: ort(fahrt.nach).pos, aufFaehre: false }
}
