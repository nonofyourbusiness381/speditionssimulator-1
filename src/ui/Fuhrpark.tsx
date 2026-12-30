import type { ReactNode } from 'react'
import spielwerte from '../data/spielwerte.json'
import { ort } from '../sim/netz'
import { abschnittBei, lenkkonto } from '../sim/spiel'
import { bekannteFahrt, plane } from '../sim/tour'
import type { Spielstand } from '../sim/typen'
import { Halteliste, Zeitstrahl } from './Tafel'
import { dauer, tag, uhr } from './format'
import { T } from './texte'

interface Props {
  stand: Spielstand
  minute: number
  aendere: (f: (s: Spielstand) => Spielstand) => void
  nimm: (id: number) => void
  auftraege: ReactNode // Auftragsliste für den gewählten LKW
}

/** Dispo-Tafel und Disposition ohne Karte. Vorerst gibt es genau einen LKW. */
export function Fuhrpark({ stand, minute, aendere, nimm, auftraege }: Props) {
  const fahrt = bekannteFahrt(stand)
  const jetzt = fahrt && abschnittBei(fahrt, minute)
  const plan = plane(stand)
  return (
    <div className="fuhrpark">
      <h2>{T.disposition}</h2>
      <article className="fahrzeug">
        <div><span>{T.fahrzeug1}</span><strong>LKW 1</strong><small>{spielwerte.fahrzeugName.wert}</small></div>
        <div><span>{T.fahrer}</span><strong>{spielwerte.fahrerName.wert}</strong><small>{T.heute}: {dauer(lenkkonto(stand).tagLenk)}</small></div>
        <div>
          <span>{T.jetzt}</span>
          <strong>{fahrt ? `▶ ${ort(fahrt.von).name} → ${ort(fahrt.nach).name}` : `■ ${T.steht} ${ort(stand.lkw.ort).name}`}</strong>
          {fahrt && jetzt && <small>{T.abschnitt[jetzt.art]} · {T.ankunft} {uhr(fahrt.ende)}</small>}
        </div>
        <div>
          <span>{T.freiIn}</span>
          <strong>{fahrt ? `${tag(plan.ende).slice(0, 11)} ${uhr(plan.ende)}` : T.freiJetzt}</strong>
          <small>{ort(plan.ort).name}</small>
        </div>
      </article>
      <Zeitstrahl stand={stand} minute={minute} ablegen={nimm} />
      <h3>{T.halteUndAuftraege}</h3>
      <Halteliste stand={stand} aendere={aendere} />
      <p className="hinweis">{T.fuhrparkHinweis}</p>
      {auftraege}
    </div>
  )
}
