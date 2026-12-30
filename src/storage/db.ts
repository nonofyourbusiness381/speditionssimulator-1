import type { Spielstand } from '../sim/typen'
import { auspacken, verpacken, type Speicherdatei } from './format'

// Es gibt genau einen Spielstand. Speichern überschreibt ihn.
const PLATZ = 'auto'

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

export async function speichern(stand: Spielstand): Promise<Speicherdatei> {
  const datei = verpacken(stand)
  await ausfuehren('readwrite', (l) => l.put(datei, PLATZ))
  return datei
}

export async function lesen(): Promise<Speicherdatei | undefined> {
  return ausfuehren('readonly', (l) => l.get(PLATZ) as IDBRequest<Speicherdatei | undefined>)
}

export async function laden(): Promise<Spielstand | null> {
  const d = await lesen()
  return d ? auspacken(d) : null
}
