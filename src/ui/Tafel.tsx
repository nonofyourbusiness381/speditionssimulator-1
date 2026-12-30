/** Dispo-Tafel: Zeitstrahl je Fahrzeug, Halteliste zum Umsortieren und Konflikte. */
import { useState } from 'react'
import { istRuhetag } from '../sim/kalender'
import { ort } from '../sim/netz'
import { absagbar, sageAb, verschiebeHalt, verschobeneHalte } from '../sim/spiel'
import { plane, type Plan, type Schritt } from '../sim/tour'
import type { Spielstand } from '../sim/typen'
import { dauer, euro, tag, uhr } from './format'
import { T } from './texte'

const PX_JE_STUNDE = 12
const zeit = (m: number) => `${tag(m).slice(0, 11)} ${uhr(m)}`
const haltText = (x: Schritt) => `${T.halt[x.halt.art]} ${ort(x.halt.ort).name}`

export const konflikte = (plan: Plan) =>
  plan.schritte.flatMap((x, i) =>
    x.spaet ? [T.konflikt(i + 1, haltText(x), zeit(x.arbeitBeginn), zeit(x.halt.art === 'laden' ? x.auftrag!.ladenBis : x.auftrag!.lieferBis), euro(x.auftrag!.strafe))] : [])

interface Props {
  stand: Spielstand
  minute: number
  aendere: (f: (s: Spielstand) => Spielstand) => void
  ablegen?: (auftragId: number) => void // Angebot auf die Zeile gezogen
}

export function Zeitstrahl({ stand, minute, ablegen }: Omit<Props, 'aendere'>) {
  const plan = plane(stand)
  const [info, setInfo] = useState('')
  const [darueber, setDarueber] = useState(false)
  const beginn = Math.floor(Math.min(minute, stand.lkw.fahrt?.startMinute ?? minute) / 360) * 360
  const ende = Math.max(plan.ende + 360, beginn + 2 * 1440)
  const x = (m: number) => ((m - beginn) / 60) * PX_JE_STUNDE
  const tage: number[] = []
  const tief: boolean[] = []
  plan.schritte.forEach((s, i) => tief.push(i > 0 && !tief[i - 1] && x(s.arbeitBeginn) - x(plan.schritte[i - 1].arbeitBeginn) < 34))
  // Mitternacht liegt 6 Stunden vor Vielfachen von 1440.
  for (let m = Math.floor((beginn + 360) / 1440) * 1440 - 360; m < ende; m += 1440) tage.push(m)

  return (
    <>
      <div className={darueber ? 'tafel darueber' : 'tafel'}
        onDragOver={(e) => { if (ablegen && e.dataTransfer.types.includes('auftrag')) e.preventDefault(), setDarueber(true) }}
        onDragLeave={() => setDarueber(false)}
        onDrop={(e) => { setDarueber(false); const id = Number(e.dataTransfer.getData('auftrag')); if (id) ablegen?.(id) }}>
        <div className="tafelzeile-name"><strong>LKW 1</strong></div>
        <div className="tafelrolle">
          <div className="tafelzeile" style={{ width: x(ende) }}>
            {tage.map((m) => (
              <div key={m} className={istRuhetag(m + 720) ? 'tafeltag ruhetag' : 'tafeltag'} style={{ left: x(m), width: 24 * PX_JE_STUNDE }}>
                {tag(m + 720).slice(0, 11)}
              </div>
            ))}
            {plan.schritte.flatMap((s, i) => s.fahrt.abschnitte.map((a) => {
              const text = `${T.abschnitt[a.art]} ${zeit(a.start)} – ${uhr(a.start + a.dauer)} (${dauer(a.dauer)}) · ${T.halt[s.halt.art]} ${ort(s.halt.ort).name}`
              return (
                <button key={`${i}-${a.start}-${a.art}`} className={`block block-${a.art}`} style={{ left: x(a.start), width: Math.max(3, x(a.start + a.dauer) - x(a.start)) }}
                  title={text} aria-label={text} onClick={() => setInfo(text)}>
                  {a.dauer / 60 * PX_JE_STUNDE > 20 ? (a.art === 'arbeit' ? T.kurzHalt[s.halt.art] : T.kurz[a.art]) : ''}
                </button>
              )
            }))}
            {plan.schritte.map((s, i) => (
              // Liegen Nummern dicht beieinander, rückt jede zweite in eine tiefere Reihe.
              <button key={i} className={`marke${s.spaet ? ' spaet' : ''}${tief[i] ? ' tief' : ''}`} style={{ left: x(s.arbeitBeginn) }}
                onClick={() => setInfo(`${i + 1}. ${haltText(s)}, ${zeit(s.arbeitBeginn)}`)} aria-label={`${i + 1}. ${haltText(s)}`}>
                {s.spaet ? '⚠' : ''}{i + 1}
              </button>
            ))}
            <div className="jetztstrich" style={{ left: x(minute) }} />
          </div>
        </div>
      </div>
      <p className="hinweis">{info || (plan.schritte.length ? T.tafelHinweis : T.tafelLeer)}</p>
    </>
  )
}

export function Halteliste({ stand, aendere }: Pick<Props, 'stand' | 'aendere'>) {
  const plan = plane(stand)
  if (!plan.schritte.length) return <p className="hinweis">{T.keineHalte}</p>
  const fest = stand.lkw.fahrt ? 1 : 0
  return (
    <>
      {konflikte(plan).map((k) => <p key={k} className="konflikt" role="alert">{k}</p>)}
      <ol className="meldungen halte">
        {plan.schritte.map((x, i) => {
          const a = x.auftrag
          const beweglich = i >= fest
          return (
            <li key={`${x.halt.art}-${x.halt.auftrag}`} draggable={beweglich}
              onDragStart={(e) => e.dataTransfer.setData('halt', String(i))}
              onDragOver={(e) => { if (beweglich && e.dataTransfer.types.includes('halt')) e.preventDefault() }}
              onDrop={(e) => { const von = e.dataTransfer.getData('halt'); if (von) aendere((s) => verschiebeHalt(s, Number(von), i)) }}>
              <strong>{i + 1}. {haltText(x)}</strong>{!beweglich && <small> · {T.faehrtGerade}</small>}
              <time>
                {x.spaet ? '⚠ ' : ''}{zeit(x.arbeitBeginn)}
                {a && ` · ${T.fensterBis} ${zeit(x.halt.art === 'laden' ? a.ladenBis : a.lieferBis)} · ${a.kunde}`}
              </time>
              {a && <small>{T.anBord(x.tonnen, x.paletten)}</small>}
              <span className="reihe">
                {beweglich && ([[-1, '▲', T.frueher], [1, '▼', T.spaeter]] as const).map(([r, zeichen, name]) =>
                  verschobeneHalte(stand, i, i + r) && <button key={r} aria-label={name} title={name} onClick={() => aendere((s) => verschiebeHalt(s, i, i + r))}>{zeichen}</button>)}
                {a && x.halt.art === 'laden' && absagbar(stand, a.id) && (
                  <button onClick={() => aendere((s) => sageAb(s, a.id))}>{T.absagen(euro(a.strafe))}</button>
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}
