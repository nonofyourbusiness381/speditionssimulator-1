import { useMemo, useState } from 'react'
import spielwerte from '../data/spielwerte.json'
import W from '../data/wirtschaft.json'
import { findeRoute, ort } from '../sim/netz'
import type { Auftragsart, Spielstand } from '../sim/typen'
import { imUmkreis } from '../sim/markt'
import { kalkuliere, naechsterStart } from '../sim/tour'
import { Begriff, OrtOptionen } from './Bausteine'
import { dauer, euro, km, tag, uhr } from './format'
import { T } from './texte'

const zeit = (m: number) => `${tag(m).slice(0, 11)} ${uhr(m)}`

type Sortierung = keyof typeof T.sortierung
const UMKREISE = [50, 100, 150, 200]

interface Props {
  stand: Spielstand
  um: string // Ort, um den gesucht wird
  setUm: (id: string) => void
  gewaehlt: number | null
  waehle: (id: number | null) => void
  nimm: (id: number) => void
}

export function AuftragPanel({ stand, um, setUm, gewaehlt, waehle, nimm }: Props) {
  const unterwegs = !!stand.lkw.fahrt
  const planbar = stand.lkw.folge.length < W.maxFolgetouren
  // Ausgangspunkt der nächsten Tour: jetzt oder nach den schon geplanten.
  const start = useMemo(() => naechsterStart(stand), [stand])
  const [sortierung, setSortierung] = useState<Sortierung>('ergebnis')
  const [art, setArt] = useState<Auftragsart | ''>('')
  const [umkreis, setUmkreis] = useState(W.marktUmkreisKm)
  const [nurFahrbar, setNurFahrbar] = useState(false)
  const [nurGewinn, setNurGewinn] = useState(false)

  // Neu rechnen nur, wenn sich der Stand ändert (höchstens einmal je Spielminute).
  const zeilen = useMemo(() => {
    return stand.angebote.filter((a) => imUmkreis(um, a.von, umkreis)).map((a) => {
      const k = !planbar || a.braucht ? null : kalkuliere(stand, a, start)
      const anfahrt = a.von === start.ort ? 0 : findeRoute(start.ort, a.von)!.km
      return { a, k, anfahrt, jeKm: a.preis / findeRoute(a.von, a.nach)!.km }
    })
  }, [stand, um, umkreis, start, planbar])

  const wert: Record<Sortierung, (z: (typeof zeilen)[0]) => number> = {
    ergebnis: (z) => (z.k ? (z.k.zuSpaetZumLaden ? -1e12 : z.k.jeTag) : z.a.braucht ? -2e12 : z.jeKm),
    preisKm: (z) => z.jeKm,
    preis: (z) => z.a.preis,
    anfahrt: (z) => -z.anfahrt,
    laden: (z) => -z.a.ladenAb,
  }
  // Beim Vorausplanen nur zeigen, was nach den laufenden Touren noch erreichbar ist.
  const erreichbar = unterwegs ? zeilen.filter((z) => (z.k ? !z.k.zuSpaetZumLaden : z.a.ladenBis > start.minute)) : zeilen
  const sichtbar = erreichbar
    .filter((z) => z.a.id === gewaehlt || (
      (!art || z.a.art === art) &&
      (!nurFahrbar || !z.a.braucht) &&
      (!nurGewinn || (z.k ? z.k.ergebnis > 0 && !z.k.zuSpaetZumLaden : !planbar && !z.a.braucht))))
    .sort((x, y) => wert[sortierung](y) - wert[sortierung](x))

  return (
    <section>
      <h2>{T.auftraege}</h2>
      <p className="hinweis">{!planbar ? T.folgeVoll(W.maxFolgetouren) : unterwegs ? T.folgeHinweis(ort(start.ort).name, zeit(start.minute)) : T.auftragHinweis}</p>
      <div className="filter">
        <label>{T.rundUm}
          <select value={um} onChange={(e) => setUm(e.target.value)}><OrtOptionen /></select>
        </label>
        <label>{T.umkreis}
          <select value={umkreis} onChange={(e) => setUmkreis(Number(e.target.value))}>
            {UMKREISE.map((u) => <option key={u} value={u}>{u} km</option>)}
          </select>
        </label>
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
        <label className="haken"><input type="checkbox" checked={nurFahrbar} onChange={(e) => setNurFahrbar(e.target.checked)} />{T.nurFahrbar}</label>
        <label className="haken"><input type="checkbox" checked={nurGewinn} onChange={(e) => setNurGewinn(e.target.checked)} />{T.nurGewinn}</label>
      </div>
      <p className="hinweis">{T.anzahl(sichtbar.length, erreichbar.length)}</p>
      {sichtbar.length === 0 && <p>{erreichbar.length ? T.nichtsGefunden : zeilen.length ? T.keineAuftraege : T.keinMarkt}</p>}
      <div className="auftragsliste">
      {sichtbar.map(({ a, k, anfahrt, jeKm }) => {
        const offen = gewaehlt === a.id
        return (
          <article key={a.id} className={offen ? 'auftrag offen' : 'auftrag'}>
            <button className="kopf" aria-expanded={offen} onClick={() => waehle(offen ? null : a.id)}>
              <span>
                <strong>{ort(a.von).name} → {ort(a.nach).name}</strong><br />
                {a.art !== 'standard' && <b>{T.art[a.art]} · </b>}{T.gut[a.gut]} · {a.tonnen} t<br />
                <small>{T.ladenKurz(zeit(a.ladenAb))}</small><br />
                <small>{T.anfahrtKurz(km(anfahrt))} · {T.jeKm(euro(jeKm))}</small>
              </span>
              <span className="rechts">
                <strong>{euro(a.preis)}</strong><br />
                {a.braucht && <small>🔒 {T.brauchtKurz[a.braucht]}</small>}
                {k && (k.zuSpaetZumLaden ? <small>{T.zuWeit}</small> : <small>{k.ergebnis >= 0 ? '▲' : '▼'} {euro(k.ergebnis)}</small>)}
              </span>
            </button>
            {offen && (
              <div className="details">
                <dl>
                  <dt>{T.gut[a.gut]}</dt><dd>{T.ladung(a.tonnen, a.paletten)}</dd>
                  <dt>{T.laden}</dt><dd>{zeit(a.ladenAb)} – {uhr(a.ladenBis)}</dd>
                  <dt>{T.liefernBis}</dt><dd>{zeit(a.lieferBis)}</dd>
                  <dt>{T.zahlungsziel}</dt><dd>{T.tage(a.zahlungszielTage)}</dd>
                  <dt>{T.strafe}</dt><dd>{euro(a.strafe)}</dd>
                </dl>
                {a.braucht && <p>🔒 {T.braucht[a.braucht]}</p>}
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
                    {k.zuSpaetZumLaden ? <p>{T.zuSpaet}</p> : <button className="haupt" onClick={() => nimm(a.id)}>{unterwegs ? T.folgeAnnehmen : T.annehmen}</button>}
                  </>
                )}
              </div>
            )}
          </article>
        )
      })}
      </div>
    </section>
  )
}
