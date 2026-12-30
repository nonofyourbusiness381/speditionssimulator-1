import { ort } from '../sim/netz'
import { folgeTouren } from '../sim/tour'
import type { Spielstand } from '../sim/typen'
import { euro, tag, uhr } from './format'
import { T } from './texte'

export function Folgetouren({ stand, absagen }: { stand: Spielstand; absagen: () => void }) {
  const touren = folgeTouren(stand)
  if (!touren.length) return <p className="hinweis">{T.keineFolge}</p>
  return (
    <ol className="meldungen">
      {touren.map((t, i) => {
        const a = t.auftrag!
        return (
          <li key={a.id}>
            <strong>{i + 1}. {ort(a.von).name} → {ort(a.nach).name}</strong>, {euro(a.preis)}
            <time>{T.ladenKurz(`${tag(a.ladenAb)} ${uhr(a.ladenAb)}`)} · {T.freiAb} {tag(t.ende)} {uhr(t.ende)}</time>
            {i === touren.length - 1 && <button onClick={absagen}>{T.absagen(euro(a.strafe))}</button>}
          </li>
        )
      })}
    </ol>
  )
}
