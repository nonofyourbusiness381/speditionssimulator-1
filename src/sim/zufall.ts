/** Mulberry32: kleiner, reproduzierbarer Zufall. Gibt [Wert 0..1, neuer Zustand]. */
export function wuerfle(zustand: number): [number, number] {
  const z = (zustand + 0x6d2b79f5) >>> 0
  let t = Math.imul(z ^ (z >>> 15), z | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, z]
}
