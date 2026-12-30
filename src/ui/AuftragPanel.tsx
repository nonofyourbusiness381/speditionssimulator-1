import { useMemo, useState } from 'react'
import spielwerte from '../data/spielwerte.json'
import W from '../data/wirtschaft.json'
import { findeRoute, ort } from '../sim/netz'
import type { Auftragsart, Spielstand } from '../sim/typen'
import { imUmkreis } from '../sim/markt'
import { plane, pruefeAuftrag } from '../sim/tour'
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
  const planbar = stand.lkw.auftraege.length < W.maxAuftraege
  const [sortierung, setSortierung] = useState<Sortierung>('ergebnis')
  const [art, setArt] = useState<Auftragsart | ''>('')
  const [umkreis, setUmkreis] = useState(W.marktUmkreisKm)
  const [nurFahrbar, setNurFahrbar] = useState(false)
  const [nurGewinn, setNurGewinn] = useState(false)
  const [nurZuladung, setNurZuladung] = useState(false)
  const [nachHause, setNachHause] = useState(false)

  // Das Durchprobieren aller Stellen im Plan ist aufwendig: nur alle 15 Spielminuten neu.
  const takt = Math.floor(stand.minute / 15)
  const basis = useMemo(() => plane(stand), [stand.lkw, takt])
  const zeilen = useMemo(() => {
    // Zuladungen liegen am Weg: dann rund um alle geplanten Halte suchen.
    const orte = nurZuladung ? [stand.lkw.ort, ...stand.lkw.halte.map((h) => h.ort)] : [um]
    return stand.angebote.filter((a) => orte.some((o) => imUmkreis(o, a.von, umkreis))).map((a) => {
      const p = a.braucht ? null : pruefeAuftrag(stand, a, basis)
      const anfahrt = a.von === basis.ort ? 0 : findeRoute(basis.ort, a.von)!.km
      return { a, p, k: typeof p === 'object' ? p : null, anfahrt, jeKm: a.preis / findeRoute(a.von, a.nach)!.km }
    })
  }, [stand.angebote, um, umkreis, basis, nurZuladung])

  const wert: Record<Sortierung, (z: (typeof zeilen)[0]) => number> = {
    ergebnis: (z) => (z.k ? z.k.jeTag : z.a.braucht ? -2e12 : -1e12),
    preisKm: (z) => z.jeKm,
    preis: (z) => z.a.preis,
    anfahrt: (z) => -z.anfahrt,
    laden: (z) => -z.a.ladenAb,
  }
  // Beim Vorausplanen nur zeigen, was sich noch in den Plan einbauen lässt.
  const erreichbar = unterwegs ? zeilen.filter((z) => z.k || (z.a.braucht && z.a.ladenBis > basis.ende)) : zeilen
  const sichtbar = erreichbar
    .filter((z) => z.a.id === gewaehlt || (
      (!art || z.a.art === art) &&
      (!nurFahrbar || !z.a.braucht) &&
      (!nurGewinn || (!!z.k && z.k.ergebnis > 0)) &&
      (!nurZuladung || !!z.k?.teilladung) &&
      (!nachHause || imUmkreis(stand.firma.sitz, z.a.nach, W.marktUmkreisKm))))
    .sort((x, y) => wert[sortierung](y) - wert[sortierung](x))

  return (
    <section>
      <h2>{T.auftraege}</h2>
      <p className="hinweis">{!planbar ? T.planVoll(W.maxAuftraege) : unterwegs ? T.planHinweis(ort(basis.ort).name, zeit(basis.ende)) : T.auftragHinweis}</p>
      <div className="filter">
        <label>{T.rundUm}
          <select value={um} disabled={nurZuladung} onChange={(e) => setUm(e.target.value)}><OrtOptionen /></select>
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
        <label className="haken"><input type="checkbox" checked={nurZuladung} onChange={(e) => setNurZuladung(e.target.checked)} />{T.nurZuladung}</label>
        <label className="haken"><input type="checkbox" checked={nachHause} onChange={(e) => setNachHause(e.target.checked)} />{T.nachHause(ort(stand.firma.sitz || 'hamburg').name)}</label>
      </div>
      <p className="hinweis">{T.anzahl(sichtbar.length, erreichbar.length)}</p>
      {sichtbar.length === 0 && <p>{erreichbar.length ? T.nichtsGefunden : zeilen.length ? T.keineAuftraege : T.keinMarkt}</p>}
      <div className="auftragsliste">
      {sichtbar.map(({ a, p, k, anfahrt, jeKm }) => {
        const offen = gewaehlt === a.id
        return (
          <article key={a.id} className={offen ? 'auftrag offen' : 'auftrag'} draggable={!!k}
            onDragStart={(e) => e.dataTransfer.setData('auftrag', String(a.id))}>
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
                {k && <small>{k.ergebnis >= 0 ? '▲' : '▼'} {euro(k.ergebnis)}{k.teilladung && <><br />⊕ {T.zuladung}</>}{k.strafe > 0 && <><br />⚠ {T.verspaetetKurz}</>}</small>}
                {typeof p === 'string' && <small>✗ {T.abgelehntKurz[p]}</small>}
              </span>
            </button>
            {offen && (
              <div className="details">
                <dl>
                  <dt>{T.gut[a.gut]}</dt><dd>{T.ladung(a.tonnen, a.paletten)}</dd>
                  <dt>{T.laden}</dt><dd>{zeit(a.ladenAb)} – {uhr(a.ladenBis)}</dd>
                  <dt>{T.liefern}</dt><dd>{a.lieferAb > a.ladenAb ? `${zeit(a.lieferAb)} – ${uhr(a.lieferBis)}` : `${T.bis} ${zeit(a.lieferBis)}`}</dd>
                  <dt>{T.zahlungsziel}</dt><dd>{T.tage(a.zahlungszielTage)}</dd>
                  <dt>{T.strafe}</dt><dd>{euro(a.strafe)}</dd>
                </dl>
                {a.braucht && <p>🔒 {T.braucht[a.braucht]}</p>}
                {typeof p === 'string' && <p>✗ {T.abgelehnt[p]}</p>}
                {k && (
                  <>
                    <h3>{T.kalkulation}</h3>
                    <dl>
                      <dt>{T.anfahrt}</dt><dd>{km(k.kmLeer)}</dd>
                      <dt>{T.transport}</dt><dd>{km(k.kmLast)}</dd>
                      <dt>{T.lenkzeit}</dt><dd>{dauer(k.lenkMinuten)}</dd>
                      <dt>{T.abholung}</dt><dd>{zeit(k.abholung)}</dd>
                      <dt>{T.ankunftKunde}</dt><dd>{zeit(k.lieferung)}</dd>
                      <dt>{T.freiAb}</dt><dd>{zeit(k.plan.ende)}</dd>
                    </dl>
                    <dl>
                      <dt>{T.preis}</dt><dd>{euro(a.preis)}</dd>
                      <dt>{T.diesel}</dt><dd>{euro(-k.kosten.diesel)}</dd>
                      <dt>{T.maut}</dt><dd>{euro(-k.kosten.maut)}</dd>
                      <dt>{T.wartung}</dt><dd>{euro(-k.kosten.wartung)}</dd>
                      <dt>{T.spesen}</dt><dd>{euro(-k.kosten.spesen)}</dd>
                      {k.strafe > 0 && <><dt>{T.abzugStrafe}</dt><dd>−{euro(k.strafe)}</dd></>}
                      <dt><Begriff wort={T.deckungsbeitrag} erklaerung={T.begriffe.deckungsbeitrag} /></dt><dd><strong>{euro(k.deckungsbeitrag)}</strong></dd>
                      <dt><Begriff wort={T.fixAnteil} erklaerung={T.begriffe.fixAnteil} /></dt><dd>−{euro(k.deckungsbeitrag - k.ergebnis)}</dd>
                      <dt>{k.ergebnis >= 0 ? T.gewinn : T.verlust}</dt><dd><strong>{euro(k.ergebnis)}</strong></dd>
                    </dl>
                    {stand.lkw.auftraege.length > 0 && <p className="hinweis">{T.zusatzHinweis}</p>}
                    {k.halte.length > 2 && <p className="hinweis">{T.reihenfolge}: {k.halte.map((h, i) => `${i + 1}. ${T.halt[h.art]} ${ort(h.ort).name}`).join(' · ')}</p>}
                    {k.strafe > 0 && <p className="konflikt">{T.verspaetet}</p>}
                    <p className="hinweis">{a.kunde}<br />{T.besetzung}: {spielwerte.fahrerName.wert}, {spielwerte.fahrzeugName.wert}</p>
                    <button className="haupt" onClick={() => nimm(a.id)}>{unterwegs ? (k.teilladung ? T.zuladen : T.folgeAnnehmen) : T.annehmen}</button>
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
