import { useEffect, useMemo, useState } from 'react'
import { findeRoute } from '../sim/netz'
import { lkwPosition } from '../sim/spiel'
import { Karte } from './Karte'
import { Menue, type Darstellung } from './Menue'
import { TourPanel } from './TourPanel'
import { dauer, tag, uhr } from './format'
import { T } from './texte'
import { useSpiel, type Tempo } from './useSpiel'

const TEMPI: Tempo[] = [1, 5, 15, 60]
type Ansicht = 'karte' | 'tour' | 'menue'

function gespeicherteDarstellung(): Darstellung {
  try {
    const d = localStorage.getItem('darstellung')
    if (d === 'hell' || d === 'dunkel') return d
  } catch {}
  return 'auto'
}

export function App() {
  const spiel = useSpiel()
  const { stand, tempo, setTempo, minute, springe } = spiel
  const [ansicht, setAnsicht] = useState<Ansicht>('karte')
  const [von, setVon] = useState(stand.lkw.ort)
  const [nach, setNach] = useState('')
  const [darstellung, setDarstellung] = useState(gespeicherteDarstellung)
  const [geraetDunkel, setGeraetDunkel] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const dunkel = darstellung === 'dunkel' || (darstellung === 'auto' && geraetDunkel)

  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)')
    const f = () => setGeraetDunkel(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.modus = dunkel ? 'dunkel' : 'hell'
    try {
      localStorage.setItem('darstellung', darstellung)
    } catch {}
  }, [darstellung, dunkel])

  // Steht der LKW woanders (Ankunft, Laden), wird das zum neuen Start.
  useEffect(() => {
    setVon(stand.lkw.ort)
    setNach('')
  }, [stand.lkw.ort, stand.seed])

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('select, input, button')) return
      if (e.code === 'Space') e.preventDefault(), setTempo((t) => (t ? 0 : 1))
      else if (e.key >= '1' && e.key <= '4') setTempo(TEMPI[+e.key - 1])
      else if (e.key === 'n') springe()
    }
    addEventListener('keydown', taste)
    return () => removeEventListener('keydown', taste)
  }, [setTempo, springe])

  const fahrt = stand.lkw.fahrt
  const vorschau = useMemo(() => (nach ? findeRoute(von, nach) : null), [von, nach])
  const pos = lkwPosition(stand, minute).pos

  if (!spiel.bereit) return null

  return (
    <div className={`app ansicht-${ansicht}`}>
      <header>
        <div className="uhr">
          <strong>{uhr(minute)}</strong>
          <span>{tag(minute)}</span>
        </div>
        <div className="tempo" role="group" aria-label={T.tempo}>
          <button aria-pressed={tempo === 0} aria-label={T.pause} title={`${T.pause} (Leertaste)`} onClick={() => setTempo(0)}>❚❚</button>
          {TEMPI.map((t, i) => (
            <button key={t} aria-pressed={tempo === t} title={`Taste ${i + 1}`} onClick={() => setTempo(t)}>{t}×</button>
          ))}
          <button disabled={!fahrt} onClick={springe} title={`${T.naechstes} (N)`} aria-label={T.naechstes}>⏭<span className="lang"> {T.naechstesKurz}</span></button>
        </div>
        <button className="menueknopf" aria-pressed={ansicht === 'menue'} onClick={() => setAnsicht(ansicht === 'menue' ? 'karte' : 'menue')}>☰ {T.menue}</button>
      </header>
      {spiel.hinweis && (
        <div className="warnung" role="alert">
          ⚠ {spiel.hinweis}
          <button onClick={() => { setAnsicht('menue'); spiel.setHinweis('') }}>{T.menue}</button>
          <button onClick={() => spiel.setHinweis('')}>{T.schliessen}</button>
        </div>
      )}
      <main>
        <Karte lkw={pos} route={fahrt?.etappen ?? vorschau?.etappen ?? []} zielId={fahrt?.nach ?? nach} dunkel={dunkel}
          onOrt={(id) => { if (!fahrt) setNach(id); setAnsicht('tour') }} />
        <aside>
          {ansicht === 'menue' ? (
            <Menue stand={stand} aendere={spiel.aendere} uebernehme={spiel.uebernehme} seed={spiel.zufallsSeed} gespeichertAm={spiel.gespeichertAm} speichereJetzt={spiel.speichereJetzt} darstellung={darstellung} setDarstellung={setDarstellung} />
          ) : (
            <TourPanel stand={stand} minute={minute} von={von} nach={nach} setVon={setVon} setNach={setNach} aendere={spiel.aendere}
              losgefahren={() => setAnsicht('karte')} />
          )}
        </aside>
        {fahrt && <div className="kurzstatus">▶ {T.ankunft} {uhr(fahrt.startMinute + fahrt.minuten)} · {T.restzeit} {dauer(fahrt.startMinute + fahrt.minuten - minute)}</div>}
      </main>
      <nav>
        {(['karte', 'tour', 'menue'] as const).map((a) => (
          <button key={a} aria-current={ansicht === a ? 'page' : undefined} onClick={() => setAnsicht(a)}>{T[a]}</button>
        ))}
      </nav>
    </div>
  )
}
