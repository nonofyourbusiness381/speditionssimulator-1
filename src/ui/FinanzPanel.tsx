import W from '../data/wirtschaft.json'
import { fixkostenMonat, kreditRate, summe } from '../sim/kosten'
import type { Spielstand } from '../sim/typen'
import { Begriff } from './Bausteine'
import { euro, tag } from './format'
import { T } from './texte'

export function FinanzPanel({ stand, factoring }: { stand: Spielstand; factoring: (id: number) => void }) {
  const b = stand.buch
  const n = stand.letzteNachkalkulation
  const ergebnis = b.erloese - b.diesel - b.maut - b.wartung - b.spesen - b.personal - b.fahrzeug - b.gemeinkosten - b.zinsen
  const kmGesamt = b.kmLeer + b.kmLast
  const zeile = (name: string, wert: number) => <><dt>{name}</dt><dd>{euro(wert)}</dd></>
  return (
    <section>
      <h2>{stand.firma.name}</h2>
      <dl>
        {zeile(T.kontostand, stand.kontostand)}
        {zeile(T.dispo, W.kontokorrentLimit)}
        {zeile(T.restschuld, stand.restschuld)}
        {zeile(T.fixkosten, fixkostenMonat())}
        {zeile(T.rate, kreditRate())}
      </dl>

      <h3>{T.offeneRechnungen}</h3>
      {stand.rechnungen.length === 0 && <p className="hinweis">{T.keineRechnungen}</p>}
      {stand.rechnungen.length > 0 && <p className="hinweis"><Begriff wort="Factoring" erklaerung={T.begriffe.factoring} /></p>}
      <ul className="meldungen">
        {[...stand.rechnungen].sort((a, z) => a.faellig - z.faellig).map((r) => (
          <li key={r.id}>
            <strong>{euro(r.betrag)}</strong> · {r.kunde}
            <time>{stand.minute > r.faellig ? T.ueberfaellig : T.faellig} {tag(r.faellig)}</time>
            <button onClick={() => factoring(r.id)}>{T.factoring(euro(r.betrag - Math.round((r.betrag * W.factoringProzent) / 100)))}</button>
          </li>
        ))}
      </ul>

      {n && (
        <>
          <h3>{T.nachkalkulation}</h3>
          <dl>
            {zeile(T.preis, n.preis)}
            {zeile(T.kosten, -summe(n))}
            {n.strafe > 0 && zeile(T.abzugStrafe, -n.strafe)}
            {zeile(T.deckungsbeitrag, n.preis - n.strafe - summe(n))}
          </dl>
        </>
      )}

      <h3>{T.guv}</h3>
      <dl>
        {zeile(T.erloese, b.erloese)}
        {zeile(T.diesel, -b.diesel)}
        {zeile(T.maut, -b.maut)}
        {zeile(T.wartung, -b.wartung)}
        {zeile(T.spesen, -b.spesen)}
        {zeile(T.personal, -b.personal)}
        {zeile(T.fahrzeug, -b.fahrzeug)}
        {zeile(T.gemeinkosten, -b.gemeinkosten)}
        {zeile(T.zinsen, -b.zinsen)}
        <dt><strong>{T.ergebnis}</strong></dt><dd><strong>{euro(ergebnis)}</strong></dd>
        <dt>{T.touren}</dt><dd>{b.touren}</dd>
        <dt><Begriff wort={T.leerAnteil} erklaerung={T.begriffe.leerkilometer} /></dt>
        <dd>{kmGesamt ? Math.round((100 * b.kmLeer) / kmGesamt) : 0} %</dd>
      </dl>
    </section>
  )
}
