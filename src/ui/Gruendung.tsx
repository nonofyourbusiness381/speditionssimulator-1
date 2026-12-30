import { useState } from 'react'
import spielwerte from '../data/spielwerte.json'
import W from '../data/wirtschaft.json'
import { OrtOptionen } from './Bausteine'
import { euro } from './format'
import { T } from './texte'

export function Gruendung({ gruenden }: { gruenden: (name: string, sitz: string) => void }) {
  const [name, setName] = useState('')
  const [sitz, setSitz] = useState(spielwerte.startOrt.wert)
  return (
    <div className="ueberlagerung">
      <form className="dialog" onSubmit={(e) => { e.preventDefault(); gruenden(name, sitz) }}>
        <h2>{T.gruendung}</h2>
        <p>{T.gruendungText(euro(W.startGuthaben), euro(W.kredit))}</p>
        <label>{T.firmenname}<input value={name} maxLength={40} required autoFocus onChange={(e) => setName(e.target.value)} /></label>
        <label>{T.standort}<select value={sitz} onChange={(e) => setSitz(e.target.value)}><OrtOptionen land="DE" /></select></label>
        <button className="haupt" disabled={!name.trim()}>{T.gruenden}</button>
      </form>
    </div>
  )
}
