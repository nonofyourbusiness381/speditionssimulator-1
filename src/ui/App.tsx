import { useEffect, useMemo, useState } from 'react'
import { factoring, gruende, lkwPosition, neuesSpiel, nimmAuftrag } from '../sim/spiel'
import { ort } from '../sim/netz'
import { baueFahrt, plane, pruefeAuftrag } from '../sim/tour'
import { AuftragPanel } from './AuftragPanel'
import { FinanzPanel } from './FinanzPanel'
import { Fuhrpark } from './Fuhrpark'
import { Gruendung } from './Gruendung'
import { konflikte } from './Tafel'
import { Karte } from './Karte'
import { Menue, type Darstellung } from './Menue'
import { TourPanel } from './TourPanel'
import { dauer, euro, tag, uhr } from './format'
import { T } from './texte'
import { useSpiel, type Tempo } from './useSpiel'

const TEMPI: Tempo[] = [1, 5, 15, 60]
type Ansicht = 'karte' | 'fuhrpark' | 'auftraege' | 'tour' | 'finanzen' | 'menue'
const REITER = ['auftraege', 'tour', 'finanzen'] as const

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
  const [ziel, setZiel] = useState('')
  const [auftragId, setAuftragId] = useState<number | null>(null)
  const [suchOrt, setSuchOrt] = useState<string | null>(null) // null: rund um den LKW
  const [auswahl, setAuswahl] = useState<{ ort: string; lkw: boolean } | null>(null) // Kästchen auf der Karte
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

  useEffect(() => {
    setZiel('')
    setAuftragId(null)
    setSuchOrt(null)
    setAuswahl(null)
  }, [stand.lkw.ort, stand.lkw.halte, stand.seed])

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('select, input, button') || !spiel.stand.firma.name) return
      if (e.code === 'Space') e.preventDefault(), setTempo((t) => (t ? 0 : 1))
      else if (e.key >= '1' && e.key <= '4') setTempo(TEMPI[+e.key - 1])
      else if (e.key === 'n') springe()
    }
    addEventListener('keydown', taste)
    return () => removeEventListener('keydown', taste)
  }, [setTempo, springe, spiel.stand.firma.name])

  const fahrt = stand.lkw.fahrt
  const plan = plane(stand)
  // Karte: gewähltes Angebot oder Leerfahrtziel als Vorschau, sonst der laufende Plan.
  const vorschau = useMemo(() => {
    const a = stand.angebote.find((x) => x.id === auftragId)
    if (a && !a.braucht) {
      const p = pruefeAuftrag(stand, a)
      return typeof p === 'string' ? null : p.plan.schritte.map((x) => x.fahrt)
    }
    if (fahrt || !ziel || ziel === stand.lkw.ort) return null
    const f = baueFahrt(stand.lkw.konto, stand.minute, stand.lkw.ort, { art: 'fahrt', auftrag: null, ort: ziel }, null, 0)
    return f && [f]
  }, [stand.lkw, stand.angebote, auftragId, ziel])
  const strecken = vorschau ?? plan.schritte.map((x) => x.fahrt)
  const anzahlKonflikte = konflikte(plan).length
  // Auf dem PC zeigt die Seitenleiste neben der Karte immer einen Reiter.
  const reiter = ansicht === 'karte' ? (fahrt ? 'tour' : 'auftraege') : ansicht
  const pos = lkwPosition(stand, minute).pos
  const lkwOrt = plan.ort // nach allen geplanten Halten
  const liste = (nachAnnahme: () => void) => (
    <AuftragPanel stand={stand} um={suchOrt ?? lkwOrt} setUm={(id) => { setSuchOrt(id); setAuftragId(null) }} gewaehlt={auftragId}
      waehle={(id) => { setAuftragId(id); setZiel('') }} nimm={(id) => { spiel.aendere((s) => nimmAuftrag(s, id)); nachAnnahme() }} />
  )

  if (!spiel.bereit) return null

  return (
    <div className={`app ansicht-${ansicht}`}>
      <header>
        <div className="uhr">
          <strong>{uhr(minute)}</strong>
          <span>{tag(minute)}</span>
        </div>
        <button className="kontoknopf" onClick={() => setAnsicht('finanzen')}>
          <span>{T.konto}</span>
          <strong>{stand.kontostand < 0 ? '⚠ ' : ''}{euro(stand.kontostand)}</strong>
        </button>
        <div className="tempo" role="group" aria-label={T.tempo}>
          <button aria-pressed={tempo === 0} aria-label={T.pause} title={`${T.pause} (Leertaste)`} onClick={() => setTempo(0)}>❚❚</button>
          {TEMPI.map((t, i) => (
            <button key={t} aria-pressed={tempo === t} title={`Taste ${i + 1}`} onClick={() => setTempo(t)}>{t}×</button>
          ))}
          <button onClick={springe} title={`${T.naechstes} (N)`} aria-label={T.naechstes}>⏭<span className="lang"> {T.naechstesKurz}</span></button>
        </div>
        <button className="fuhrparkknopf" aria-pressed={ansicht === 'fuhrpark'} onClick={() => setAnsicht(ansicht === 'fuhrpark' ? 'karte' : 'fuhrpark')}>🚛 {T.fuhrpark}</button>
        <button className="menueknopf" aria-pressed={ansicht === 'menue'} onClick={() => setAnsicht(ansicht === 'menue' ? 'karte' : 'menue')}>☰ {T.menue}</button>
      </header>
      {(stand.kontostand < 0 || stand.insolvenzAb !== null) && !stand.insolvent && (
        <div className="warnung" role="alert">
          ⚠ {stand.insolvenzAb !== null ? T.warnFrist(`${tag(stand.insolvenzAb)}, ${uhr(stand.insolvenzAb)}`) : T.warnMinus}
          <button onClick={() => setAnsicht('finanzen')}>{T.zurLoesung}</button>
        </div>
      )}
      {anzahlKonflikte > 0 && (
        <div className="warnung" role="alert">
          ⚠ {T.warnKonflikt(anzahlKonflikte)}
          <button onClick={() => setAnsicht('fuhrpark')}>{T.zurDispo}</button>
        </div>
      )}
      {spiel.hinweis && (
        <div className="warnung" role="alert">
          ⚠ {spiel.hinweis}
          <button onClick={() => { setAnsicht('menue'); spiel.setHinweis('') }}>{T.menue}</button>
          <button onClick={() => spiel.setHinweis('')}>{T.schliessen}</button>
        </div>
      )}
      <main>
        <Karte lkw={pos} route={strecken.flatMap((f) => f.etappen)} zielId={strecken[strecken.length - 1]?.nach ?? ''} dunkel={dunkel}
          onOrt={(id) => setAuswahl({ ort: id, lkw: false })} onLkw={() => setAuswahl({ ort: lkwOrt, lkw: true })} />
        {auswahl && (
          <div className="auswahl" role="dialog">
            <strong>{auswahl.lkw ? T.beimLkw(ort(auswahl.ort).name) : ort(auswahl.ort).name}</strong>
            <button className="haupt" onClick={() => { setSuchOrt(auswahl.ort); setAuftragId(null); setZiel(''); setAnsicht('auftraege'); setAuswahl(null) }}>{T.auftraegeHier}</button>
            {!fahrt && auswahl.ort !== stand.lkw.ort && (
              <button onClick={() => { setZiel(auswahl.ort); setAuftragId(null); setAnsicht('tour'); setAuswahl(null) }}>{T.hierhin}</button>
            )}
            <button onClick={() => setAuswahl(null)}>{T.schliessen}</button>
          </div>
        )}
        {ansicht === 'fuhrpark' && <Fuhrpark stand={stand} minute={minute} aendere={spiel.aendere} nimm={(id) => spiel.aendere((s) => nimmAuftrag(s, id))} auftraege={liste(() => {})} />}
        <aside>
          {reiter !== 'menue' && reiter !== 'fuhrpark' && (
            <div className="reiter">
              {REITER.map((r) => <button key={r} aria-pressed={reiter === r} onClick={() => setAnsicht(r)}>{T[r]}</button>)}
            </div>
          )}
          {reiter === 'fuhrpark' ? null : reiter === 'menue' ? (
            <Menue stand={stand} aendere={spiel.aendere} uebernehme={spiel.uebernehme} seed={spiel.zufallsSeed} gespeichertAm={spiel.gespeichertAm} speichereJetzt={spiel.speichereJetzt} darstellung={darstellung} setDarstellung={setDarstellung} />
          ) : reiter === 'auftraege' ? (
            liste(() => setAnsicht('karte'))
          ) : reiter === 'finanzen' ? (
            <FinanzPanel stand={stand} factoring={(id) => spiel.aendere((s) => factoring(s, id))} />
          ) : (
            <TourPanel stand={stand} minute={minute} ziel={ziel} setZiel={(id) => { setZiel(id); setAuftragId(null) }} aendere={spiel.aendere}
              losgefahren={() => setAnsicht('karte')} />
          )}
        </aside>
        {fahrt && <div className="kurzstatus">▶ {T.ankunft} {uhr(fahrt.ende)} · {T.restzeit} {dauer(fahrt.ende - minute)}</div>}
      </main>
      <nav>
        {(['karte', 'fuhrpark', ...REITER, 'menue'] as const).map((a) => (
          <button key={a} aria-current={ansicht === a ? 'page' : undefined} onClick={() => setAnsicht(a)}>{T[a]}</button>
        ))}
      </nav>
      {!stand.firma.name && <Gruendung gruenden={(name, sitz) => { spiel.aendere((s) => gruende(s, name, sitz)); setAnsicht('karte') }} />}
      {stand.insolvent && (
        <div className="ueberlagerung">
          <div className="dialog" role="alertdialog">
            <h2>✗ {T.insolvent}</h2>
            <p>{T.insolventText}</p>
            <button className="haupt" onClick={() => spiel.uebernehme(neuesSpiel(spiel.zufallsSeed()))}>{T.neuesSpiel}</button>
          </div>
        </div>
      )}
    </div>
  )
}
