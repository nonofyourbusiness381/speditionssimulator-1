import type { Spielstand } from '../sim/typen'
import { auspacken, verpacken, type Speicherdatei } from './format'

export const PLAETZE = ['auto', '1', '2', '3'] as const
export type Platz = (typeof PLAETZE)[number]

const LAGER = 'spielstaende'

function oeffnen(): Promise<IDBDatabase> {
  return new Promise((ok, fehler) => {
    const a = indexedDB.open('speditionssimulator', 1)
    a.onupgradeneeded = () => a.result.createObjectStore(LAGER)
    a.onsuccess = () => ok(a.result)
    a.onerror = () => fehler(a.error)
  })
}

async function ausfuehren<T>(modus: IDBTransactionMode, aktion: (l: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await oeffnen()
  try {
    return await new Promise<T>((ok, fehler) => {
      const t = db.transaction(LAGER, modus)
      const a = aktion(t.objectStore(LAGER))
      t.oncomplete = () => ok(a.result)
      t.onerror = t.onabort = () => fehler(t.error)
    })
  } finally {
    db.close()
  }
}

export async function speichern(platz: Platz, stand: Spielstand): Promise<void> {
  await ausfuehren('readwrite', (l) => l.put(verpacken(stand), platz))
}

export async function lesen(platz: Platz): Promise<Speicherdatei | undefined> {
  return ausfuehren('readonly', (l) => l.get(platz) as IDBRequest<Speicherdatei | undefined>)
}

export async function laden(platz: Platz): Promise<Spielstand | null> {
  const d = await lesen(platz)
  return d ? auspacken(d) : null
}
