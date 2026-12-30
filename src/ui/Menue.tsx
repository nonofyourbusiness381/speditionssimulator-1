import { useEffect, useRef, useState } from 'react'
import karte from '../data/karte.json'
import { neuesSpiel } from '../sim/spiel'
import type { Spielstand } from '../sim/typen'
import { PLAETZE, laden, lesen, speichern, type Platz } from '../storage/db'
import { SpeicherFehler, auspacken, verpacken } from '../storage/format'
import { tag, uhr } from './format'
import { T } from './texte'

export type Darstellung = 'auto' | 'hell' | 'dunkel'

interface Props {
  stand: Spielstand
  aendere: (f: (s: Spielstand) => Spielstand) => void
  uebernehme: (s: Spielstand) => void
  seed: () => number
  darstellung: Darstellung
  setDarstellung: (d: Darstellung) => void
}

const fehlerText = (e: unknown) => (e instanceof SpeicherFehler ? T.fehler[e.grund] : T.fehler.unbekannt)

export function Menue({ stand, aendere, uebernehme, seed, darstellung, setDarstellung }: Props) {
  const [info, setInfo] = useState<Partial<Record<Platz, string>>>({})
  const [meldung, setMeldung] = useState('')
  const [frage, setFrage] = useState('') // Rückfrage direkt in der Oberfläche statt Browser-Dialog
  const [dauerhaft, setDauerhaft] = useState<boolean | null>(null)
  const datei = useRef<HTMLInputElement>(null)

  async function auffrischen() {
    const neu: Partial<Record<Platz, string>> = {}
    for (const p of PLAETZE) {
      const d = await lesen(p).catch(() => undefined)
      if (d?.stand) neu[p] = `${tag(d.stand.minute)} ${uhr(d.stand.minute)}`
    }
    setInfo(neu)
  }
  useEffect(() => {
    auffrischen()
    navigator.storage?.persisted?.().then(setDauerhaft)
  }, [])

  async function sichern(p: Platz) {
    setFrage('')
    try {
      await speichern(p, stand)
      setMeldung(T.gespeichert)
      await auffrischen()
    } catch {
      setMeldung(T.speichernFehlt)
    }
  }
  async function hole(p: Platz) {
    try {
      const s = await laden(p)
      if (s) uebernehme(s), setMeldung(T.geladen)
    } catch (e) {
      setMeldung(fehlerText(e))
    }
  }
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
          onChange={(e) => aendere((s) => ({ ...s, einstellungen: { pauseBeiAnkunft: e.target.checked } }))} />
        {T.pauseBeiAnkunft}
      </label>
      <label>{T.darstellung}
        <select value={darstellung} onChange={(e) => setDarstellung(e.target.value as Darstellung)}>
          <option value="auto">{T.auto}</option><option value="hell">{T.hell}</option><option value="dunkel">{T.dunkel}</option>
        </select>
      </label>

      <h2>{T.spielstaende}</h2>
      <p role="status">{meldung}</p>
      {PLAETZE.map((p) => (
        <div className="platz" key={p}>
          <div><strong>{p === 'auto' ? T.autoPlatz : T.platz(p)}</strong><span>{info[p] ?? T.leer}</span></div>
          {p !== 'auto' && (
            <button onClick={() => (info[p] && frage !== p ? setFrage(p) : sichern(p))}>{frage === p ? T.ueberschreiben : T.speichern}</button>
          )}
          <button disabled={!info[p]} onClick={() => hole(p)}>{T.laden}</button>
        </div>
      ))}

      <h3>{T.sicherung}</h3>
      <div className="reihe">
        <button onClick={herunterladen}>{T.herunterladen}</button>
        <button onClick={() => datei.current!.click()}>{T.einlesen}</button>
        <input ref={datei} type="file" accept=".json,application/json" hidden onChange={(e) => einlesen(e.target.files?.[0])} />
      </div>
      {dauerhaft !== null && <p className="hinweis">{dauerhaft ? T.dauerhaftJa : T.dauerhaftNein}</p>}

      <h3>{T.neuesSpiel}</h3>
      {frage === 'neu' ? (
        <>
          <p>{T.neuFragen}</p>
          <div className="reihe">
            <button onClick={() => { uebernehme(neuesSpiel(seed())); setFrage('') }}>{T.jaNeu}</button>
            <button onClick={() => setFrage('')}>{T.abbrechen}</button>
          </div>
        </>
      ) : (
        <button onClick={() => setFrage('neu')}>{T.neuesSpiel}</button>
      )}

      <h2>{T.quellen}</h2>
      <ul className="quellen">
        {karte.quellen.map((q) => <li key={q.url}><a href={q.url} target="_blank" rel="noreferrer">{q.name}</a></li>)}
        <li>{T.faehrzeiten}: {karte.faehrQuellen.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer">[{i + 1}] </a>)}</li>
      </ul>
    </section>
  )
}
