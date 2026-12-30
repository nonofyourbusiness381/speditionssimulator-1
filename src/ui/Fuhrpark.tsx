import type { ReactNode } from 'react'
import spielwerte from '../data/spielwerte.json'
import { ort } from '../sim/netz'
import { abschnittBei, lenkkonto } from '../sim/spiel'
import { naechsterStart } from '../sim/tour'
import type { Spielstand } from '../sim/typen'
import { Folgetouren } from './Folgetouren'
import { dauer, tag, uhr } from './format'
import { T } from './texte'

interface Props {
  stand: Spielstand
  minute: number
  absagen: () => void
  auftraege: ReactNode // Auftragsliste für den gewählten LKW
}

/** Übersicht aller Fahrzeuge und Disposition ohne Karte. Vorerst gibt es genau einen LKW. */
export function Fuhrpark({ stand, minute, absagen, auftraege }: Props) {
  const fahrt = stand.lkw.fahrt
  const jetzt = fahrt && abschnittBei(fahrt, minute)
  const frei = naechsterStart(stand)
  return (
    <div className="fuhrpark">
      <h2>{T.fuhrpark}</h2>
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
          <strong>{fahrt ? `${tag(frei.minute).slice(0, 11)} ${uhr(frei.minute)}` : T.freiJetzt}</strong>
          <small>{ort(frei.ort).name}</small>
        </div>
        <div className="folge"><span>{T.folgetouren}</span><Folgetouren stand={stand} absagen={absagen} /></div>
      </article>
      <p className="hinweis">{T.fuhrparkHinweis}</p>
      {auftraege}
    </div>
  )
}
