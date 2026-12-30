/** Automatische Testspieler: spielen ohne Oberfläche, um die Wirtschaft zu prüfen. */
import W from '../data/wirtschaft.json'
import { imUmkreis } from './markt'
import { factoring, gruende, neuesSpiel, nimmAuftrag, vorruecken } from './spiel'
import { kalkuliere } from './tour'
import type { Spielstand } from './typen'

export type Strategie = 'planlos' | 'solide' | 'optimiert'

function entscheide(s: Spielstand, strategie: Strategie): Spielstand {
  // Wer plant, holt sich bei knapper Kasse das Geld aus offenen Rechnungen.
  if (strategie !== 'planlos')
    while (s.kontostand < 500_000 && s.rechnungen.length) s = factoring(s, s.rechnungen[0].id)
  if (s.lkw.fahrt || s.insolvent) return s
  const moeglich = s.angebote
    .filter((a) => !a.braucht && imUmkreis(s.lkw.ort, a.von, W.marktUmkreisKm))
    .map((a) => ({ a, k: kalkuliere(s, a) })).filter((x) => !x.k.zuSpaetZumLaden)
  if (!moeglich.length) return s
  if (strategie === 'planlos') return nimmAuftrag(s, moeglich[0].a.id) // nimmt blind irgendein Angebot
  const beste = moeglich.sort((x, y) => y.k.jeTag - x.k.jeTag)[0]
  // „solide“ nimmt alles, was die variablen Kosten deutlich deckt, „optimiert“ wartet auf Gewinn.
  const gutGenug = strategie === 'solide' ? beste.k.deckungsbeitrag > 0 && beste.k.jeTag > -5000 : beste.k.jeTag > 3000
  return gutGenug ? nimmAuftrag(s, beste.a.id) : s
}

export function simuliere(strategie: Strategie, seed: number, tage: number) {
  let s = gruende(neuesSpiel(seed), 'Testspedition', 'hannover')
  s = { ...s, einstellungen: { pauseBeiAnkunft: false } }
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
