import { useState } from 'react'
import { ORTE } from '../sim/netz'

/** Fachbegriff: Antippen zeigt die Erklärung. */
export function Begriff({ wort, erklaerung }: { wort: string; erklaerung: string }) {
  const [offen, setOffen] = useState(false)
  return (
    <>
      <button type="button" className="begriff" aria-expanded={offen} onClick={() => setOffen(!offen)}>{wort} ⓘ</button>
      {offen && <span className="erklaerung">{erklaerung}</span>}
    </>
  )
}

const SORTIERT = [...ORTE].sort((a, b) => a.name.localeCompare(b.name, 'de'))
export const OrtOptionen = ({ land }: { land?: string }) =>
  SORTIERT.filter((o) => !land || o.land === land).map((o) => <option key={o.id} value={o.id}>{o.name} ({o.land})</option>)
