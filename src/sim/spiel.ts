import spielwerte from '../data/spielwerte.json'
import W from '../data/wirtschaft.json'
import { datum } from './kalender'
import { kreditRate, personalMonat, spesen, streckenKosten, summe } from './kosten'
import { kontoBei, neuesKonto, ruhen, type Lenkkonto } from './lenkzeiten'
import { MARKT_TAKT, fuelleMarkt } from './markt'
import { KANTEN, etappenLinie, findeRoute, gibtOrt, ort, punktAuf } from './netz'
import { ausgeruht, baueFahrt, plane, pruefeAuftrag } from './tour'
import type { Buchhaltung, Fahrt, Halt, Meldung, Punkt, Reise, Spielstand, Stoerung } from './typen'
import { wuerfle } from './zufall'

const MAX_MELDUNGEN = 50
const leeresBuch = (): Buchhaltung => ({
  erloese: 0, diesel: 0, maut: 0, wartung: 0, spesen: 0, personal: 0, fahrzeug: 0, gemeinkosten: 0, zinsen: 0,
  touren: 0, kmLeer: 0, kmLast: 0,
})

export { datum }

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
    lkw: { ort: spielwerte.startOrt.wert, fahrt: null, halte: [], auftraege: [], reise: null, konto: neuesKonto(), freiSeit: 0 },
    angebote: [],
    rechnungen: [],
    buch: leeresBuch(),
    letzteNachkalkulation: null,
    naechsteNummer: 1,
    meldungen: [],
    einstellungen: { pauseBeiAnkunft: true, pauseBeiStoerung: true },
  }
}

export function gruende(s: Spielstand, name: string, sitz: string): Spielstand {
  if (s.firma.name || !name.trim() || !gibtOrt(sitz)) return s
  return fuelleMarkt({ ...s, firma: { name: name.trim().slice(0, 40), sitz }, lkw: { ...s.lkw, ort: sitz } })
}

const melde = (s: Spielstand, m: Meldung): Spielstand => ({ ...s, meldungen: [m, ...s.meldungen].slice(0, MAX_MELDUNGEN) })

/** Würfelt, was auf der nächsten Strecke schiefgeht. Die Vorschau kennt das nicht. */
function wuerfleStoerungen(s: Spielstand, halt: Halt, km: number): { stoerungen: Stoerung[]; zufall: number } {
  let zufall = s.zufall
  const w = () => {
    const [x, z] = wuerfle(zufall)
    zufall = z
    return x
  }
  const stoerungen: Stoerung[] = []
  const dazu = (art: Stoerung['art'], prozent: number) => {
    const { minutenMin, minutenMax } = W.stoerungen[art]
    if (w() * 100 < prozent) stoerungen.push({ art, minuten: Math.round(minutenMin + w() * (minutenMax - minutenMin)) })
  }
  if (km >= 50) {
    dazu('stau', (W.stoerungen.stau.prozentJe100km * km) / 100)
    dazu('panne', (W.stoerungen.panne.prozentJe1000km * km) / 1000)
  }
  if (halt.art !== 'fahrt') dazu('rampe', W.stoerungen.rampe.prozentJeHalt)
  return { stoerungen, zufall }
}

/** Startet die Strecke zum ersten offenen Halt. */
function fahreWeiter(s: Spielstand): Spielstand {
  const halt = s.lkw.halte[0]
  const zuLaden = new Set(s.lkw.halte.filter((h) => h.art === 'laden').map((h) => h.auftrag))
  const tonnen = s.lkw.auftraege.reduce((t, a) => t + (zuLaden.has(a.id) ? 0 : a.tonnen), 0)
  const a = s.lkw.auftraege.find((x) => x.id === halt.auftrag) ?? null
  const { stoerungen, zufall } = wuerfleStoerungen(s, halt, lkwKm(s.lkw.ort, halt.ort))
  const konto = ausgeruht(s)
  const fahrt = baueFahrt(konto, s.minute, s.lkw.ort, halt, a, tonnen, stoerungen)!
  const reise: Reise = s.lkw.reise ?? { seit: s.minute, diesel: 0, maut: 0, wartung: 0, spesen: 0, preis: 0, strafe: 0, standgeld: 0, nach: halt.ort }
  const neu = { ...s, zufall, lkw: { ...s.lkw, fahrt, konto, freiSeit: s.minute, reise } }
  return fahrt.km ? melde(neu, { minute: s.minute, art: 'abfahrt', von: fahrt.von, nach: fahrt.nach }) : neu
}

const lkwKm = (von: string, nach: string) => findeRoute(von, nach)?.km ?? 0

/** Nimmt einen Auftrag an und fügt Laden und Entladen an der besten Stelle in den Plan ein. */
export function nimmAuftrag(s: Spielstand, id: number): Spielstand {
  const a = s.angebote.find((x) => x.id === id)
  if (!a || a.braucht || !s.firma.name || s.insolvent) return s
  const p = pruefeAuftrag(s, a)
  if (typeof p === 'string') return s
  let neu: Spielstand = {
    ...s,
    angebote: s.angebote.filter((x) => x.id !== id),
    lkw: { ...s.lkw, halte: p.halte, auftraege: [...s.lkw.auftraege, a] },
  }
  if (!neu.lkw.fahrt) neu = fahreWeiter(neu)
  return fuelleMarkt(neu, false) // sofort passende Ladungen am neuen Ziel anbieten
}

/** Steht der Auftrag noch aus und fährt der LKW nicht gerade dorthin, kann er abgesagt werden. */
export function absagbar(s: Spielstand, id: number): boolean {
  const i = s.lkw.halte.findIndex((h) => h.auftrag === id && h.art === 'laden')
  return i >= (s.lkw.fahrt ? 1 : 0) && !s.insolvent
}

/** Auftrag wieder absagen. Der Kunde verlangt dafür die Vertragsstrafe. */
export function sageAb(s: Spielstand, id: number): Spielstand {
  const a = s.lkw.auftraege.find((x) => x.id === id)
  if (!a || !absagbar(s, id)) return s
  const neu: Spielstand = {
    ...s,
    kontostand: s.kontostand - a.strafe,
    lkw: { ...s.lkw, halte: s.lkw.halte.filter((h) => h.auftrag !== id), auftraege: s.lkw.auftraege.filter((x) => x.id !== id) },
    buch: { ...s.buch, erloese: s.buch.erloese - a.strafe },
  }
  return pruefeKonto(s, melde(neu, { minute: s.minute, art: 'absage', kunde: a.kunde, cent: a.strafe }))
}

/** Neue Reihenfolge der Halte, wenn sie möglich ist: erst laden, dann entladen, nie überladen. */
export function verschobeneHalte(s: Spielstand, von: number, nach: number): Halt[] | null {
  const fest = s.lkw.fahrt ? 1 : 0
  const n = s.lkw.halte.length
  if (von === nach || von < fest || nach < fest || von >= n || nach >= n) return null
  const halte = [...s.lkw.halte]
  halte.splice(nach, 0, ...halte.splice(von, 1))
  const falschherum = halte.some((h, i) => h.art === 'entladen' && halte.findIndex((x) => x.auftrag === h.auftrag && x.art === 'laden') > i)
  return falschherum || plane(s, halte).ueberladen ? null : halte
}

export function verschiebeHalt(s: Spielstand, von: number, nach: number): Spielstand {
  const halte = verschobeneHalte(s, von, nach)
  return halte && !s.insolvent ? { ...s, lkw: { ...s.lkw, halte } } : s
}

export function leerfahrt(s: Spielstand, nach: string): Spielstand {
  if (!s.firma.name || s.insolvent || s.lkw.fahrt || !gibtOrt(nach) || !findeRoute(s.lkw.ort, nach)) return s
  return fuelleMarkt(fahreWeiter({ ...s, lkw: { ...s.lkw, halte: [{ art: 'fahrt', auftrag: null, ort: nach }] } }), false)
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

/** Der LKW hat den ersten Halt erledigt: laden oder liefern, dann weiter oder Feierabend. */
function beendeFahrt(s: Spielstand): Spielstand {
  const fahrt = s.lkw.fahrt!
  const [halt, ...halte] = s.lkw.halte
  const k = streckenKosten(fahrt.km, fahrt.tonnen)
  const reise = { ...s.lkw.reise!, nach: halt.ort }
  reise.diesel += k.diesel
  reise.maut += k.maut
  reise.wartung += k.wartung
  let neu: Spielstand = {
    ...s,
    lkw: { ...s.lkw, ort: halt.ort, fahrt: null, halte, reise, konto: fahrt.kontoEnde, freiSeit: fahrt.ende },
    kontostand: s.kontostand - summe(k),
    buch: {
      ...s.buch,
      diesel: s.buch.diesel + k.diesel,
      maut: s.buch.maut + k.maut,
      wartung: s.buch.wartung + k.wartung,
      kmLeer: s.buch.kmLeer + (fahrt.tonnen ? 0 : fahrt.km),
      kmLast: s.buch.kmLast + (fahrt.tonnen ? fahrt.km : 0),
    },
  }
  const a = s.lkw.auftraege.find((x) => x.id === halt.auftrag)
  const arbeit = [...fahrt.abschnitte].reverse().find((x) => x.art === 'arbeit')
  // Standgeld: Lange Wartezeit an der Rampe bezahlt der Kunde.
  const wartezeit = fahrt.stoerungen.find((x) => x.art === 'rampe')?.minuten ?? 0
  const standgeld = Math.round((Math.max(0, wartezeit - W.standgeldFreiMinuten) * W.standgeldCentJeStunde) / 60)
  if (standgeld) reise.standgeld += standgeld

  if (a && halt.art === 'laden') {
    const zuSpaet = arbeit!.start > a.ladenBis
    neu.lkw.auftraege = neu.lkw.auftraege.map((x) => (x.id === a.id ? { ...x, zuSpaet } : x))
    neu = melde(neu, { minute: s.minute, art: 'geladen', in: halt.ort, kunde: a.kunde })
    if (standgeld) neu = rechnung(neu, a.kunde, standgeld, a.zahlungszielTage)
  } else if (a) {
    const strafe = a.zuSpaet || arbeit!.start > a.lieferBis ? a.strafe : 0
    reise.preis += a.preis
    reise.strafe += strafe
    neu.lkw.auftraege = neu.lkw.auftraege.filter((x) => x.id !== a.id)
    neu = rechnung(neu, a.kunde, a.preis - strafe + standgeld, a.zahlungszielTage)
    neu = { ...neu, buch: { ...neu.buch, touren: neu.buch.touren + 1 } }
    neu = melde(neu, { minute: s.minute, art: 'geliefert', nach: a.nach, cent: a.preis - strafe + standgeld, strafe, standgeld })
  }

  if (neu.lkw.halte.length) return pruefeKonto(s, fahreWeiter(neu))

  // Feierabend: Spesen für die ganze Reise abrechnen.
  reise.spesen = spesen(fahrt.ende - reise.seit)
  neu = {
    ...neu,
    kontostand: neu.kontostand - reise.spesen,
    buch: { ...neu.buch, spesen: neu.buch.spesen + reise.spesen },
    lkw: { ...neu.lkw, reise: null },
    letzteNachkalkulation: reise.preis ? reise : neu.letzteNachkalkulation,
  }
  if (!a) neu = melde(neu, { minute: s.minute, art: 'ankunft', nach: halt.ort })
  return pruefeKonto(s, neu)
}

/** Schreibt eine Rechnung; manche Kunden zahlen verspätet. */
function rechnung(s: Spielstand, kunde: string, betrag: number, zielTage: number): Spielstand {
  const [spaet, z1] = wuerfle(s.zufall)
  const [wieSpaet, z2] = wuerfle(z1)
  const faellig = s.minute + zielTage * 1440
  const verzug = spaet * 100 < W.verspaetetZahlerProzent ? (5 + Math.floor(wieSpaet * (W.verzugTageMax - 4))) * 1440 : 0
  return {
    ...s,
    zufall: z2,
    naechsteNummer: s.naechsteNummer + 1,
    rechnungen: [...s.rechnungen, { id: s.naechsteNummer, kunde, betrag, faellig, zahltAm: faellig + verzug }],
    buch: { ...s.buch, erloese: s.buch.erloese + betrag },
  }
}

/** Nächste noch nicht gemeldete Störung der laufenden Strecke. */
function naechsteStoerung(fahrt: Fahrt) {
  const reihe = [...fahrt.stoerungen].sort((x, y) => Number(x.art === 'rampe') - Number(y.art === 'rampe'))
  const x = reihe[fahrt.gemeldet]
  const wann = x && fahrt.abschnitte.find((a) => a.art === x.art)
  return wann ? { ...x, start: wann.start } : null
}

function meldeStoerung(s: Spielstand, x: Stoerung): Spielstand {
  const cent = x.art === 'panne' ? W.stoerungen.panne.kostenCent : 0
  const neu: Spielstand = {
    ...s,
    kontostand: s.kontostand - cent,
    lkw: { ...s.lkw, fahrt: { ...s.lkw.fahrt!, gemeldet: s.lkw.fahrt!.gemeldet + 1 } },
    buch: { ...s.buch, wartung: s.buch.wartung + cent },
  }
  return pruefeKonto(s, melde(neu, { minute: s.minute, art: 'stoerung', stoerung: x.art, minuten: x.minuten, cent }))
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
  const fahrt = s.lkw.fahrt
  if (fahrt) {
    const stoerung = naechsteStoerung(fahrt)
    if (stoerung)
      t.push({ minute: stoerung.start, pausiert: s.einstellungen.pauseBeiStoerung, tue: (x) => meldeStoerung(x, stoerung) })
    else {
      // Zwischenhalte beim Laden halten die Uhr nicht an.
      const wichtig = s.lkw.halte[0].art !== 'laden'
      t.push({ minute: fahrt.ende, pausiert: wichtig && s.einstellungen.pauseBeiAnkunft, tue: beendeFahrt })
    }
  }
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
  const fahrt = s.lkw.fahrt
  if (!fahrt) return naechsterMarkt(s.minute)
  return Math.max(s.minute, naechsteStoerung(fahrt)?.start ?? fahrt.ende)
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
    stand = t.tue({ ...stand, minute: Math.max(stand.minute, t.minute) })
    const warnung = vorher.insolvenzAb === null && stand.insolvenzAb !== null
    const insMinus = vorher.kontostand >= 0 && stand.kontostand < 0
    if (t.pausiert || warnung || insMinus) return { stand, angehalten: true }
  }
  // Vor der Gründung und nach der Insolvenz steht die Welt still.
  if (!stand.firma.name || stand.insolvent) return { stand, angehalten: true }
  return { stand: { ...stand, minute: ziel }, angehalten: false }
}

export const abschnittBei = (f: Fahrt, minute: number) => f.abschnitte.find((a) => minute < a.start + a.dauer)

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
