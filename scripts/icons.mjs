// Erzeugt die App-Symbole (eigene einfache Zeichnung: Sattelzug).
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

function png(n) {
  const roh = Buffer.alloc((n * 3 + 1) * n)
  const inRechteck = (x, y, [a, b, c, d]) => x >= a && x < c && y >= b && y < d
  const rad = (x, y, cx) => Math.hypot(x - cx, y - 0.68) < 0.065
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i / n, y = j / n
      let f = [21, 88, 176]
      if (inRechteck(x, y, [0.16, 0.33, 0.62, 0.63]) || inRechteck(x, y, [0.66, 0.42, 0.83, 0.65])) f = [255, 255, 255]
      if (inRechteck(x, y, [0.72, 0.45, 0.8, 0.52])) f = [21, 88, 176]
      if (rad(x, y, 0.25) || rad(x, y, 0.39) || rad(x, y, 0.75)) f = [255, 164, 92]
      roh.set(f, j * (n * 3 + 1) + 1 + i * 3)
    }
  const block = (typ, daten) => {
    const inhalt = Buffer.concat([Buffer.from(typ), daten])
    const laenge = Buffer.alloc(4), pruef = Buffer.alloc(4)
    laenge.writeUInt32BE(daten.length)
    pruef.writeUInt32BE(crc32(inhalt))
    return Buffer.concat([laenge, inhalt, pruef])
  }
  const kopf = Buffer.alloc(13)
  kopf.writeUInt32BE(n, 0)
  kopf.writeUInt32BE(n, 4)
  kopf.set([8, 2], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), block('IHDR', kopf), block('IDAT', deflateSync(roh)), block('IEND', Buffer.alloc(0))])
}
for (const n of [192, 512]) writeFileSync(new URL(`../public/icon-${n}.png`, import.meta.url), png(n))
