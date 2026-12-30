import { useMemo } from 'react'
import { ORTE, findeRoute, ort } from '../sim/netz'
import { lkwPosition, naechstesEreignis, starteFahrt } from '../sim/spiel'
import type { Spielstand } from '../sim/typen'
import { dauer, km, tag, uhr } from './format'
import { T } from './texte'

const SORTIERT = [...ORTE].sort((a, b) => a.name.localeCompare(b.name, 'de'))
const Optionen = () => SORTIERT.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.land})</option>)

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
  const plan = useMemo(() => (nach ? findeRoute(von, nach) : null), [von, nach])
  const ankunft = naechstesEreignis(stand)
  const anteil = fahrt ? Math.min(1, (minute - fahrt.startMinute) / fahrt.minuten) : 0

  return (
    <section>
      <h2>{T.meinLkw}</h2>
      {fahrt ? (
        <>
          <p className="status">▶ {lkwPosition(stand, minute).aufFaehre ? T.aufFaehre : T.unterwegs}: {ort(fahrt.von).name} → {ort(fahrt.nach).name}</p>
          <progress value={anteil} max={1} />
          <dl>
            <dt>{T.ankunft}</dt><dd>{tag(ankunft!)}, {uhr(ankunft!)}</dd>
            <dt>{T.restzeit}</dt><dd>{dauer(ankunft! - minute)}</dd>
            <dt>{T.strasse}</dt><dd>{km(fahrt.km)}</dd>
            {fahrt.faehreKm > 0 && <><dt>{T.faehre}</dt><dd>{km(fahrt.faehreKm)}</dd></>}
          </dl>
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
              <dt>{T.dauer}</dt><dd>{dauer(plan.minuten)}</dd>
              <dt>{T.ankunft}</dt><dd>{tag(stand.minute + plan.minuten)}, {uhr(stand.minute + plan.minuten)}</dd>
            </dl>
          ) : (
            <p className="hinweis">{T.keineRoute}</p>
          )}
          <button className="haupt" disabled={!plan} onClick={() => { aendere((s) => starteFahrt(s, von, nach)); losgefahren() }}>{T.losfahren}</button>
        </>
      )}
      <p className="hinweis">{T.ohnePausen}</p>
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
