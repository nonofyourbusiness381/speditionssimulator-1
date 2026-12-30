import { useCallback, useEffect, useRef, useState } from 'react'
import { naechstesEreignis, neuesSpiel, vorruecken } from '../sim/spiel'
import type { Spielstand } from '../sim/typen'
import { laden, lesen, speichern } from '../storage/db'
import { SpeicherFehler } from '../storage/format'
import { T } from './texte'

export type Tempo = 0 | 1 | 5 | 15 | 60
const zufallsSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

/** Verbindet die reine Simulation mit der echten Uhr. */
export function useSpiel() {
  const [stand, setStand] = useState<Spielstand>(() => neuesSpiel(zufallsSeed()))
  const [tempo, setTempo] = useState<Tempo>(0)
  const [bruch, setBruch] = useState(0) // angefangene Spielminute, nur für die Anzeige
  const [bereit, setBereit] = useState(false)
  const [hinweis, setHinweis] = useState('')
  const ref = useRef(stand)
  const rest = useRef(0)
  const gesichert = useRef<Spielstand | null>(null)

  const setze = useCallback((s: Spielstand) => {
    ref.current = s
    setStand(s)
  }, [])

  const ersetze = useCallback((s: Spielstand) => {
    rest.current = 0
    setBruch(0)
    setTempo(0)
    setze(s)
  }, [setze])

  // Automatischen Stand laden. Schlägt das fehl, bleibt er unangetastet.
  const autoGesperrt = useRef(false)
  useEffect(() => {
    lesen().then((d) => d && setGespeichertAm(d.gespeichertAm), () => {})
    laden()
      .then((s) => s && ersetze(s))
      .catch((e) => {
        autoGesperrt.current = true
        setHinweis(e instanceof SpeicherFehler ? T.fehler[e.grund] : T.speichernFehlt)
      })
      .finally(() => setBereit(true))
    navigator.storage?.persist?.().catch(() => {})
  }, [ersetze])

  const [gespeichertAm, setGespeichertAm] = useState('')
  const sichere = useCallback(async () => {
    const s = ref.current
    try {
      const d = await speichern(s)
      gesichert.current = s
      setGespeichertAm(d.gespeichertAm)
      return true
    } catch {
      setHinweis(T.speichernFehlt)
      return false
    }
  }, [])
  const autoSpeichern = useCallback(() => {
    if (!autoGesperrt.current && gesichert.current !== ref.current) sichere()
  }, [sichere])
  /** Der Speichern-Knopf: hebt auch eine Sperre nach einem unlesbaren Stand auf. */
  const speichereJetzt = useCallback(() => {
    autoGesperrt.current = false
    return sichere()
  }, [sichere])

  useEffect(() => {
    if (!bereit) return
    const takt = setInterval(autoSpeichern, 3000)
    const verstecken = () => document.visibilityState === 'hidden' && autoSpeichern()
    document.addEventListener('visibilitychange', verstecken)
    window.addEventListener('pagehide', autoSpeichern)
    return () => {
      clearInterval(takt)
      document.removeEventListener('visibilitychange', verstecken)
      window.removeEventListener('pagehide', autoSpeichern)
    }
  }, [bereit, autoSpeichern])

  // Die Uhr: bei Tempo 1 entspricht 1 echte Sekunde 1 Spielminute.
  useEffect(() => {
    if (!tempo) return
    let letzte = performance.now()
    const takt = setInterval(() => {
      const jetzt = performance.now()
      // Im Hintergrund steht die Zeit; große Sprünge (Ruhezustand) werden verworfen.
      const sekunden = document.visibilityState === 'hidden' ? 0 : Math.min(0.5, (jetzt - letzte) / 1000)
      letzte = jetzt
      rest.current += sekunden * tempo
      const ganze = Math.floor(rest.current)
      if (ganze) {
        rest.current -= ganze
        const r = vorruecken(ref.current, ganze)
        setze(r.stand)
        if (r.angehalten) {
          rest.current = 0
          setTempo(0)
        }
      }
      setBruch(rest.current)
    }, 100)
    return () => clearInterval(takt)
  }, [tempo, setze])

  const springe = useCallback(() => {
    const ziel = naechstesEreignis(ref.current)
    if (ziel === null) return
    setze(vorruecken(ref.current, ziel - ref.current.minute).stand)
    rest.current = 0
    setBruch(0)
    setTempo(0)
  }, [setze])

  const aendere = useCallback(
    (f: (s: Spielstand) => Spielstand) => {
      autoGesperrt.current = false
      setze(f(ref.current))
    },
    [setze],
  )
  const uebernehme = useCallback(
    (s: Spielstand) => {
      autoGesperrt.current = false
      ersetze(s)
      autoSpeichern()
    },
    [ersetze, autoSpeichern],
  )

  return { stand, tempo, setTempo, minute: stand.minute + bruch, bereit, hinweis, setHinweis, springe, aendere, uebernehme, zufallsSeed, gespeichertAm, speichereJetzt }
}
