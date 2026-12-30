import { useEffect, useRef, useState } from 'react'
import karte from '../data/karte.json'
import { neuesSpiel } from '../sim/spiel'
import type { Spielstand } from '../sim/typen'
import { SpeicherFehler, auspacken, verpacken } from '../storage/format'
import { tag, uhr } from './format'
import { T } from './texte'

export type Darstellung = 'auto' | 'hell' | 'dunkel'

interface Props {
  stand: Spielstand
  aendere: (f: (s: Spielstand) => Spielstand) => void
  uebernehme: (s: Spielstand) => void
  seed: () => number
  gespeichertAm: string
  speichereJetzt: () => Promise<boolean>
  darstellung: Darstellung
  setDarstellung: (d: Darstellung) => void
}

const zeitpunkt = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })
const fehlerText = (e: unknown) => (e instanceof SpeicherFehler ? T.fehler[e.grund] : T.fehler.unbekannt)

export function Menue({ stand, aendere, uebernehme, seed, gespeichertAm, speichereJetzt, darstellung, setDarstellung }: Props) {
  const [meldung, setMeldung] = useState('')
  const [frage, setFrage] = useState(false) // Rückfrage direkt in der Oberfläche statt Browser-Dialog
  const [dauerhaft, setDauerhaft] = useState<boolean | null>(null)
  const datei = useRef<HTMLInputElement>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setDauerhaft)
  }, [])

  function herunterladen() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(verpacken(stand))], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'speditionssimulator-sicherung.json'
    a.click()
    URL.revokeObjectURL(url)
  }
  async function einlesen(f: File | undefined) {
    if (!f) return
    try {
      if (f.size > 1_000_000) throw new SpeicherFehler('fremd')
      uebernehme(auspacken(JSON.parse(await f.text())))
      setMeldung(T.geladen)
    } catch (e) {
      setMeldung(fehlerText(e))
    }
    datei.current!.value = ''
  }

  return (
    <section>
      <h2>{T.einstellungen}</h2>
      <label className="haken">
        <input type="checkbox" checked={stand.einstellungen.pauseBeiAnkunft}
          onChange={(e) => aendere((s) => ({ ...s, einstellungen: { ...s.einstellungen, pauseBeiAnkunft: e.target.checked } }))} />
        {T.pauseBeiAnkunft}
      </label>
      <label className="haken">
        <input type="checkbox" checked={stand.einstellungen.pauseBeiStoerung}
          onChange={(e) => aendere((s) => ({ ...s, einstellungen: { ...s.einstellungen, pauseBeiStoerung: e.target.checked } }))} />
        {T.pauseBeiStoerung}
      </label>
      <label>{T.darstellung}
        <select value={darstellung} onChange={(e) => setDarstellung(e.target.value as Darstellung)}>
          <option value="auto">{T.auto}</option><option value="hell">{T.hell}</option><option value="dunkel">{T.dunkel}</option>
        </select>
      </label>

      <h2>{T.spielstand}</h2>
      <button className="haupt" onClick={async () => setMeldung((await speichereJetzt()) ? T.gespeichert : T.speichernFehlt)}>{T.speichern}</button>
      <p role="status">{meldung}</p>
      {gespeichertAm && <p>{T.zuletzt(zeitpunkt.format(new Date(gespeichertAm)))}</p>}
      <p className="hinweis">{T.speicherHinweis}</p>

      <details>
        <summary>{T.sicherung}</summary>
        <p className="hinweis">{T.sicherungHinweis}</p>
        <div className="reihe">
          <button onClick={herunterladen}>{T.herunterladen}</button>
          <button onClick={() => datei.current!.click()}>{T.einlesen}</button>
          <input ref={datei} type="file" accept=".json,application/json" hidden onChange={(e) => einlesen(e.target.files?.[0])} />
        </div>
        {dauerhaft !== null && <p className="hinweis">{dauerhaft ? T.dauerhaftJa : T.dauerhaftNein}</p>}
      </details>

      <h3>{T.neuesSpiel}</h3>
      {frage ? (
        <>
          <p>{T.neuFragen}</p>
          <div className="reihe">
            <button onClick={() => { uebernehme(neuesSpiel(seed())); setFrage(false) }}>{T.jaNeu}</button>
            <button onClick={() => setFrage(false)}>{T.abbrechen}</button>
          </div>
        </>
      ) : (
        <button onClick={() => setFrage(true)}>{T.neuesSpiel}</button>
      )}

      <h2>{T.quellen}</h2>
      <ul className="quellen">
        {karte.quellen.map((q) => <li key={q.url}><a href={q.url} target="_blank" rel="noreferrer">{q.name}</a></li>)}
        <li>{T.faehrzeiten}: {karte.faehrQuellen.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer">[{i + 1}] </a>)}</li>
      </ul>
    </section>
  )
}
