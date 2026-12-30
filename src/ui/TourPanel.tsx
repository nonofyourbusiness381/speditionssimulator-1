import { useMemo } from 'react'
import { ORTE, ort } from '../sim/netz'
import { abschnittBei, lenkkonto, planeTour, starteFahrt } from '../sim/spiel'
import type { Fahrt, Spielstand } from '../sim/typen'
import { dauer, km, tag, uhr } from './format'
import { T } from './texte'

const SORTIERT = [...ORTE].sort((a, b) => a.name.localeCompare(b.name, 'de'))
const Optionen = () => SORTIERT.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.land})</option>)

const lenkMinuten = (f: Fahrt) => f.abschnitte.reduce((s, a) => s + (a.art === 'fahren' ? a.dauer : 0), 0)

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
  von: string
  nach: string
  setVon: (id: string) => void
  setNach: (id: string) => void
  aendere: (f: (s: Spielstand) => Spielstand) => void
  losgefahren: () => void
}

export function TourPanel({ stand, minute, von, nach, setVon, setNach, aendere, losgefahren }: Props) {
  const fahrt = stand.lkw.fahrt
  const plan = useMemo(() => (nach ? planeTour(stand, von, nach) : null), [stand, von, nach])
  const anteil = fahrt ? Math.min(1, (minute - fahrt.startMinute) / (fahrt.ende - fahrt.startMinute)) : 0
  const jetzt = fahrt && abschnittBei(fahrt, minute)
  const konto = lenkkonto(stand)

  return (
    <section>
      <h2>{T.meinLkw}</h2>
      {fahrt ? (
        <>
          <p className="status">
            {jetzt?.art === 'fahren' || jetzt?.art === 'faehre' ? '▶' : '❚❚'} {jetzt && T.abschnitt[jetzt.art]}
            {jetzt && jetzt.art !== 'fahren' && ` ${T.bis} ${uhr(jetzt.start + jetzt.dauer)}`}: {ort(fahrt.von).name} → {ort(fahrt.nach).name}
          </p>
          <progress value={anteil} max={1} />
          <dl>
            <dt>{T.ankunft}</dt><dd>{tag(fahrt.ende)}, {uhr(fahrt.ende)}</dd>
            <dt>{T.restzeit}</dt><dd>{dauer(fahrt.ende - minute)}</dd>
            <dt>{T.strasse}</dt><dd>{km(fahrt.km)}</dd>
            {fahrt.faehreKm > 0 && <><dt>{T.faehre}</dt><dd>{km(fahrt.faehreKm)}</dd></>}
            <dt>{T.heute}</dt><dd>{dauer(konto.tagLenk)}</dd>
            <dt>{T.dieseWoche}</dt><dd>{dauer(konto.wocheLenk)}</dd>
          </dl>
          <Halte fahrt={fahrt} ab={minute} />
        </>
      ) : (
        <>
          <p className="status">■ {T.steht} {ort(stand.lkw.ort).name}</p>
          <label>{T.start}<select value={von} onChange={(e) => setVon(e.target.value)}><Optionen /></select></label>
          <label>{T.ziel}<select value={nach} onChange={(e) => setNach(e.target.value)}><option value="">{T.zielWaehlen}</option><Optionen /></select></label>
          {von !== stand.lkw.ort && <p className="hinweis">{T.setzHinweis}</p>}
          {plan ? (
            <dl>
              <dt>{T.strasse}</dt><dd>{km(plan.km)}</dd>
              {plan.faehreKm > 0 && <><dt>{T.faehre}</dt><dd>{km(plan.faehreKm)}</dd></>}
              <dt>{T.lenkzeit}</dt><dd>{dauer(lenkMinuten(plan))}</dd>
              <dt>{T.dauer}</dt><dd>{dauer(plan.ende - plan.startMinute)}</dd>
              <dt>{T.ankunft}</dt><dd>{tag(plan.ende)}, {uhr(plan.ende)}</dd>
            </dl>
          ) : (
            <p className="hinweis">{T.keineRoute}</p>
          )}
          {plan && <Halte fahrt={plan} ab={stand.minute} />}
          <button className="haupt" disabled={!plan} onClick={() => { aendere((s) => starteFahrt(s, von, nach)); losgefahren() }}>{T.losfahren}</button>
        </>
      )}
      <p className="hinweis">{T.faehrtMit}</p>
      <h2>{T.meldungen}</h2>
      {stand.meldungen.length === 0 && <p className="hinweis">{T.keineMeldungen}</p>}
      <ul className="meldungen">
        {stand.meldungen.map((m, i) => (
          <li key={stand.meldungen.length - i}>
            <time>{tag(m.minute)} {uhr(m.minute)}</time>
            {m.art === 'ankunft' ? `✓ ${T.angekommen(ort(m.nach).name)}` : `▶ ${T.abfahrt(ort(m.von).name, ort(m.nach).name)}`}
          </li>
        ))}
      </ul>
    </section>
  )
}
