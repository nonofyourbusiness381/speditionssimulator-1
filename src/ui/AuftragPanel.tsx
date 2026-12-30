import spielwerte from '../data/spielwerte.json'
import { ort } from '../sim/netz'
import type { Spielstand } from '../sim/typen'
import { kalkuliere } from '../sim/tour'
import { Begriff } from './Bausteine'
import { dauer, euro, km, tag, uhr } from './format'
import { T } from './texte'

const zeit = (m: number) => `${tag(m).slice(0, 11)} ${uhr(m)}`

interface Props {
  stand: Spielstand
  gewaehlt: number | null
  waehle: (id: number | null) => void
  nimm: (id: number) => void
}

export function AuftragPanel({ stand, gewaehlt, waehle, nimm }: Props) {
  const frei = !stand.lkw.fahrt
  return (
    <section>
      <h2>{T.auftraege}</h2>
      <p className="hinweis">{frei ? T.auftragHinweis : T.auftragLaeuft}</p>
      {stand.angebote.length === 0 && <p>{T.keineAuftraege}</p>}
      {stand.angebote.map((a) => {
        const offen = gewaehlt === a.id
        const k = frei ? kalkuliere(stand, a) : null
        return (
          <article key={a.id} className={offen ? 'auftrag offen' : 'auftrag'}>
            <button className="kopf" aria-expanded={offen} onClick={() => waehle(offen ? null : a.id)}>
              <span><strong>{ort(a.von).name} → {ort(a.nach).name}</strong><br />{a.kunde} · {zeit(a.ladenAb)}</span>
              <span className="rechts">
                <strong>{euro(a.preis)}</strong><br />
                {k && (k.zuSpaetZumLaden ? T.zuSpaet.slice(0, 1) : `${k.ergebnis >= 0 ? T.gewinn : T.verlust}`)}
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
                    <p className="hinweis">{T.besetzung}: {spielwerte.fahrerName.wert}, {spielwerte.fahrzeugName.wert}</p>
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
