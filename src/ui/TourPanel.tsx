import { useMemo } from 'react'
import { ort } from '../sim/netz'
import { abschnittBei, leerfahrt, lenkkonto } from '../sim/spiel'
import { ausgeruht, baueFahrt, bekannteFahrt } from '../sim/tour'
import type { Fahrt, Meldung, Spielstand } from '../sim/typen'
import { spesen, streckenKosten, summe } from '../sim/kosten'
import { OrtOptionen } from './Bausteine'
import { Halteliste } from './Tafel'
import { dauer, euro, km, tag, uhr } from './format'
import { T } from './texte'

function meldungsText(m: Meldung): string {
  switch (m.art) {
    case 'abfahrt': return `▶ ${T.abfahrt(ort(m.von).name, ort(m.nach).name)}`
    case 'ankunft': return `✓ ${T.angekommen(ort(m.nach).name)}`
    case 'geliefert': return `✓ ${T.geliefert(ort(m.nach).name, euro(m.cent))}${m.strafe ? T.mitStrafe(euro(m.strafe)) : ''}${m.standgeld ? T.mitStandgeld(euro(m.standgeld)) : ''}`
    case 'geladen': return `✓ ${T.geladenIn(ort(m.in).name, m.kunde)}`
    case 'stoerung': return `⚠ ${T.stoerung[m.stoerung](dauer(m.minuten))}${m.cent ? T.reparatur(euro(m.cent)) : ''}`
    case 'zahlung': return `€ ${T.zahlung(m.kunde, euro(m.cent))}`
    case 'fixkosten': return `€ ${T.fixGebucht(euro(m.cent))}`
    case 'konto': return `⚠ ${T.kontoMinus(euro(m.cent))}`
    case 'absage': return `✗ ${T.absageMeldung(m.kunde, euro(m.cent))}`
    case 'insolvent': return `✗ ${T.insolventMeldung}`
  }
}

function Halte({ fahrt, ab }: { fahrt: Fahrt; ab: number }) {
  const halte = fahrt.abschnitte.filter((a) => a.art !== 'fahren' && a.start + a.dauer > ab)
  if (!halte.length) return null
  return (
    <>
      <h3>{T.stopps}</h3>
      <ul className="meldungen">
        {halte.map((a) => (
          <li key={a.start}><time>{tag(a.start)} {uhr(a.start)}</time>{T.abschnitt[a.art]}, {dauer(a.dauer)}</li>
        ))}
      </ul>
    </>
  )
}

interface Props {
  stand: Spielstand
  minute: number
  ziel: string
  setZiel: (id: string) => void
  aendere: (f: (s: Spielstand) => Spielstand) => void
  losgefahren: () => void
}

export function TourPanel({ stand, minute, ziel, setZiel, aendere, losgefahren }: Props) {
  const fahrt = bekannteFahrt(stand)
  const plan = useMemo(
    () => (ziel && !fahrt && ziel !== stand.lkw.ort ? baueFahrt(ausgeruht(stand), stand.minute, stand.lkw.ort, { art: 'fahrt', auftrag: null, ort: ziel }, null, 0) : null),
    [stand, ziel, fahrt],
  )
  const anteil = fahrt ? Math.min(1, (minute - fahrt.startMinute) / (fahrt.ende - fahrt.startMinute)) : 0
  const jetzt = fahrt && abschnittBei(fahrt, minute)
  const konto = lenkkonto(stand)
  const rollt = jetzt?.art === 'fahren' || jetzt?.art === 'faehre'

  return (
    <section>
      <h2>{T.meinLkw}</h2>
      {fahrt ? (
        <>
          <p className="status">
            {rollt ? '▶' : '❚❚'} {jetzt && T.abschnitt[jetzt.art]}
            {jetzt && jetzt.art !== 'fahren' && ` ${T.bis} ${uhr(jetzt.start + jetzt.dauer)}`}: {ort(fahrt.von).name} → {ort(fahrt.nach).name}
          </p>
          <progress value={anteil} max={1} />
          <dl>
            <dt>{T.ankunft}</dt><dd>{tag(fahrt.ende)}, {uhr(fahrt.ende)}</dd>
            <dt>{T.restzeit}</dt><dd>{dauer(fahrt.ende - minute)}</dd>
            <dt>{T.strasse}</dt><dd>{km(fahrt.km)}</dd>
            <dt>{T.heute}</dt><dd>{dauer(konto.tagLenk)}</dd>
            <dt>{T.dieseWoche}</dt><dd>{dauer(konto.wocheLenk)}</dd>
          </dl>
          <h3>{T.halteUndAuftraege}</h3>
          <Halteliste stand={stand} aendere={aendere} />
          <Halte fahrt={fahrt} ab={minute} />
        </>
      ) : (
        <>
          <p className="status">■ {T.steht} {ort(stand.lkw.ort).name}</p>
          <h3>{T.leerfahrt}</h3>
          <p className="hinweis">{T.leerfahrtText}</p>
          <label>{T.ziel}<select value={ziel} onChange={(e) => setZiel(e.target.value)}><option value="">{T.zielWaehlen}</option><OrtOptionen /></select></label>
          {plan && (
            <>
              <dl>
                <dt>{T.strasse}</dt><dd>{km(plan.km)}</dd>
                <dt>{T.freiAb}</dt><dd>{tag(plan.ende)}, {uhr(plan.ende)}</dd>
                <dt>{T.kosten}</dt><dd>{euro(summe(streckenKosten(plan.km, 0)) + spesen(plan.ende - stand.minute))}</dd>
              </dl>
              <button className="haupt" onClick={() => { aendere((s) => leerfahrt(s, ziel)); losgefahren() }}>{T.losfahren}</button>
            </>
          )}
        </>
      )}
      <p className="hinweis">{T.faehrtMit}</p>
      <h2>{T.meldungen}</h2>
      {stand.meldungen.length === 0 && <p className="hinweis">{T.keineMeldungen}</p>}
      <ul className="meldungen">
        {stand.meldungen.map((m, i) => (
          <li key={stand.meldungen.length - i}><time>{tag(m.minute)} {uhr(m.minute)}</time>{meldungsText(m)}</li>
        ))}
      </ul>
    </section>
  )
}
