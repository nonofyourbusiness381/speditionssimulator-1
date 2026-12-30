/** Automatische Testspieler: spielen ohne Oberfläche, um die Wirtschaft zu prüfen. */
import W from '../data/wirtschaft.json'
import { imUmkreis } from './markt'
import { factoring, gruende, neuesSpiel, nimmAuftrag, vorruecken } from './spiel'
import { plane, pruefeAuftrag, type Angebotspruefung } from './tour'
import type { Spielstand } from './typen'

export type Strategie = 'planlos' | 'solide' | 'optimiert'

function entscheide(s: Spielstand, strategie: Strategie): Spielstand {
  // Wer plant, holt sich bei knapper Kasse das Geld aus offenen Rechnungen.
  if (strategie !== 'planlos')
    while (s.kontostand < 500_000 && s.rechnungen.length) s = factoring(s, s.rechnungen[0].id)
  if (s.lkw.fahrt || s.insolvent) return s
  const beste = (stand: Spielstand) => {
    const basis = plane(stand)
    const wo = stand.lkw.fahrt ? stand.lkw.halte[0].ort : stand.lkw.ort
    return stand.angebote
      .filter((a) => !a.braucht && imUmkreis(wo, a.von, W.marktUmkreisKm))
      .map((a) => ({ a, p: pruefeAuftrag(stand, a, basis) }))
      .filter((x): x is { a: typeof x.a; p: Angebotspruefung } => typeof x.p !== 'string')
  }
  const moeglich = beste(s)
  if (!moeglich.length) return s
  if (strategie === 'planlos') return nimmAuftrag(s, moeglich[0].a.id) // nimmt blind irgendein Angebot
  const top = moeglich.sort((x, y) => y.p.jeTag - x.p.jeTag)[0]
  // „solide“ nimmt alles, was die variablen Kosten deutlich deckt, „optimiert“ wartet auf Gewinn.
  const gutGenug = strategie === 'solide' ? top.p.deckungsbeitrag > 0 && top.p.jeTag > -5000 : top.p.jeTag > 3000
  if (!gutGenug) return s
  let neu = nimmAuftrag(s, top.a.id)
  // „optimiert“ lädt passende Teilladungen dazu.
  while (strategie === 'optimiert' && neu.lkw.auftraege.length < 3) {
    const dazu = beste(neu).filter((x) => x.p.teilladung && x.p.ergebnis > 10_000 && x.p.strafe === 0).sort((x, y) => y.p.ergebnis - x.p.ergebnis)[0]
    if (!dazu) break
    neu = nimmAuftrag(neu, dazu.a.id)
  }
  return neu
}

export function simuliere(strategie: Strategie, seed: number, tage: number) {
  let s = gruende(neuesSpiel(seed), 'Testspedition', 'hannover')
  s = { ...s, einstellungen: { pauseBeiAnkunft: false, pauseBeiStoerung: false } }
  const ende = tage * 1440
  let tiefstand = s.kontostand
  while (s.minute < ende && !s.insolvent) {
    s = entscheide(s, strategie)
    const naechstes = s.lkw.fahrt ? s.lkw.fahrt.ende : (Math.floor(s.minute / 240) + 1) * 240 // schaut alle 4 Stunden nach
    s = vorruecken(s, naechstes - s.minute).stand
    tiefstand = Math.min(tiefstand, s.kontostand)
  }
  const offen = s.rechnungen.reduce((a, r) => a + r.betrag, 0)
  return { insolvent: s.insolvent, tage: Math.round(s.minute / 1440), vermoegen: s.kontostand + offen - s.restschuld, tiefstand, stand: s }
}
