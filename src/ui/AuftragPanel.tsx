import { useMemo, useState } from 'react'
import spielwerte from '../data/spielwerte.json'
import { findeRoute, ort } from '../sim/netz'
import type { Auftragsart, Spielstand } from '../sim/typen'
import { kalkuliere } from '../sim/tour'
import { Begriff } from './Bausteine'
import { dauer, euro, km, tag, uhr } from './format'
import { T } from './texte'

const zeit = (m: number) => `${tag(m).slice(0, 11)} ${uhr(m)}`

type Sortierung = keyof typeof T.sortierung
const NAH_KM = 150

interface Props {
  stand: Spielstand
  gewaehlt: number | null
  waehle: (id: number | null) => void
  nimm: (id: number) => void
}

export function AuftragPanel({ stand, gewaehlt, waehle, nimm }: Props) {
  const frei = !stand.lkw.fahrt
  const [sortierung, setSortierung] = useState<Sortierung>('ergebnis')
  const [art, setArt] = useState<Auftragsart | ''>('')
  const [nurNah, setNurNah] = useState(false)
  const [nurGewinn, setNurGewinn] = useState(false)

  // Neu rechnen nur, wenn sich der Stand ändert (höchstens einmal je Spielminute).
  const zeilen = useMemo(() => {
    const standort = stand.lkw.fahrt?.nach ?? stand.lkw.ort
    return stand.angebote.map((a) => {
      const k = stand.lkw.fahrt ? null : kalkuliere(stand, a)
      const anfahrt = a.von === standort ? 0 : findeRoute(standort, a.von)!.km
      return { a, k, anfahrt, jeKm: a.preis / findeRoute(a.von, a.nach)!.km }
    })
  }, [stand])

  const wert: Record<Sortierung, (z: (typeof zeilen)[0]) => number> = {
    ergebnis: (z) => (z.k ? (z.k.zuSpaetZumLaden ? -Infinity : z.k.jeTag) : z.jeKm),
    preisKm: (z) => z.jeKm,
    preis: (z) => z.a.preis,
    anfahrt: (z) => -z.anfahrt,
    laden: (z) => -z.a.ladenAb,
  }
  const sichtbar = zeilen
    .filter((z) => z.a.id === gewaehlt || (
      (!art || z.a.art === art) &&
      (!nurNah || z.anfahrt <= NAH_KM) &&
      (!nurGewinn || !z.k || (z.k.ergebnis > 0 && !z.k.zuSpaetZumLaden))))
    .sort((x, y) => wert[sortierung](y) - wert[sortierung](x))

  return (
    <section>
      <h2>{T.auftraege}</h2>
      <p className="hinweis">{frei ? T.auftragHinweis : T.auftragLaeuft}</p>
      <div className="filter">
        <label>{T.sortieren}
          <select value={sortierung} onChange={(e) => setSortierung(e.target.value as Sortierung)}>
            {Object.entries(T.sortierung).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>{T.artFilter}
          <select value={art} onChange={(e) => setArt(e.target.value as Auftragsart | '')}>
            <option value="">{T.alleArten}</option>
            {Object.entries(T.art).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="haken"><input type="checkbox" checked={nurNah} onChange={(e) => setNurNah(e.target.checked)} />{T.nurNah}</label>
        <label className="haken"><input type="checkbox" checked={nurGewinn} onChange={(e) => setNurGewinn(e.target.checked)} />{T.nurGewinn}</label>
      </div>
      <p className="hinweis">{T.anzahl(sichtbar.length, stand.angebote.length)}</p>
      {sichtbar.length === 0 && <p>{stand.angebote.length ? T.nichtsGefunden : T.keineAuftraege}</p>}
      {sichtbar.map(({ a, k, anfahrt, jeKm }) => {
        const offen = gewaehlt === a.id
        return (
          <article key={a.id} className={offen ? 'auftrag offen' : 'auftrag'}>
            <button className="kopf" aria-expanded={offen} onClick={() => waehle(offen ? null : a.id)}>
              <span>
                <strong>{ort(a.von).name} → {ort(a.nach).name}</strong><br />
                {a.art !== 'standard' && <b>{T.art[a.art]} · </b>}{a.tonnen} t · {zeit(a.ladenAb)}<br />
                <small>{T.anfahrtKurz(km(anfahrt))} · {T.jeKm(euro(jeKm))}</small>
              </span>
              <span className="rechts">
                <strong>{euro(a.preis)}</strong><br />
                {k && (k.zuSpaetZumLaden ? <small>{T.zuWeit}</small> : <small>{k.ergebnis >= 0 ? '▲' : '▼'} {euro(k.ergebnis)}</small>)}
              </span>
            </button>
            {offen && (
              <div className="details">
                <dl>
                  <dt>{T.ladung(a.tonnen, a.paletten)}</dt><dd />
                  <dt>{T.laden}</dt><dd>{zeit(a.ladenAb)} – {uhr(a.ladenBis)}</dd>
                  <dt>{T.liefernBis}</dt><dd>{zeit(a.lieferBis)}</dd>
                  <dt>{T.zahlungsziel}</dt><dd>{T.tage(a.zahlungszielTage)}</dd>
                  <dt>{T.strafe}</dt><dd>{euro(a.strafe)}</dd>
                </dl>
                {k && (
                  <>
                    <h3>{T.kalkulation}</h3>
                    <dl>
                      <dt>{T.anfahrt}</dt><dd>{km(k.tour.kmLeer)}</dd>
                      <dt>{T.transport}</dt><dd>{km(k.tour.kmLast)}</dd>
                      <dt>{T.lenkzeit}</dt><dd>{dauer(k.tour.abschnitte.reduce((s, x) => s + (x.art === 'fahren' ? x.dauer : 0), 0))}</dd>
                      <dt>{T.ankunftKunde}</dt><dd>{zeit(k.tour.ankunftKunde)}</dd>
                      <dt>{T.freiAb}</dt><dd>{zeit(k.tour.ende)}</dd>
                    </dl>
                    <dl>
                      <dt>{T.preis}</dt><dd>{euro(a.preis)}</dd>
                      <dt>{T.diesel}</dt><dd>−{euro(k.kosten.diesel)}</dd>
                      <dt>{T.maut}</dt><dd>−{euro(k.kosten.maut)}</dd>
                      <dt>{T.wartung}</dt><dd>−{euro(k.kosten.wartung)}</dd>
                      <dt>{T.spesen}</dt><dd>−{euro(k.kosten.spesen)}</dd>
                      {k.strafe > 0 && <><dt>{T.abzugStrafe}</dt><dd>−{euro(k.strafe)}</dd></>}
                      <dt><Begriff wort={T.deckungsbeitrag} erklaerung={T.begriffe.deckungsbeitrag} /></dt><dd><strong>{euro(k.deckungsbeitrag)}</strong></dd>
                      <dt><Begriff wort={T.fixAnteil} erklaerung={T.begriffe.fixAnteil} /></dt><dd>−{euro(k.deckungsbeitrag - k.ergebnis)}</dd>
                      <dt>{k.ergebnis >= 0 ? T.gewinn : T.verlust}</dt><dd><strong>{euro(k.ergebnis)}</strong></dd>
                    </dl>
                    {k.strafe > 0 && <p>{T.verspaetet}</p>}
                    <p className="hinweis">{a.kunde}<br />{T.besetzung}: {spielwerte.fahrerName.wert}, {spielwerte.fahrzeugName.wert}</p>
                    {k.zuSpaetZumLaden ? <p>{T.zuSpaet}</p> : <button className="haupt" onClick={() => nimm(a.id)}>{T.annehmen}</button>}
                  </>
                )}
              </div>
            )}
          </article>
        )
      })}
    </section>
  )
}
