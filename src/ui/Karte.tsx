import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import karte from '../data/karte.json'
import { KANTEN, ORTE, etappenLinie, ort } from '../sim/netz'
import type { Etappe, OrtArt, Punkt } from '../sim/typen'
import { T } from './texte'

// Mercator-Projektion in eine Einheitswelt
const welt = ([lon, lat]: Punkt): Punkt => [
  (lon + 180) / 360,
  0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI),
]

const LAND = (karte.laender as unknown as { ring: Punkt[] }[]).map((l) => l.ring.map(welt))
const WEGE = KANTEN.map((k) => ({ linie: k.linie.map(welt), faehre: (k.faehreKm ?? 0) > k.km }))
const PUNKTE = ORTE.map((o) => ({ ...o, w: welt(o.pos) }))
const WICHTIG = new Set(['hamburg', 'berlin', 'muenchen', 'paris', 'london', 'madrid', 'rom', 'warschau', 'wien', 'stockholm', 'istanbul', 'lissabon', 'rotterdam', 'mailand'])
const MITTEL = new Set(['koeln', 'frankfurt', 'lyon', 'barcelona', 'prag', 'budapest', 'bukarest', 'kopenhagen', 'oslo', 'athen', 'dublin', 'zuerich', 'marseille', 'belgrad', 'sofia', 'riga', 'helsinki', 'manchester', 'bordeaux', 'sevilla', 'neapel'])

const ZEICHEN: Record<OrtArt, string> = { stadt: '', hafen: '⚓', grenze: '‖', pass: '▲', tunnel: '∩', faehre: '⛴' }

interface Sicht { x: number; y: number; z: number } // Mittelpunkt (Weltkoordinaten) und Pixel je Welt

interface Props {
  lkw: Punkt
  route: Etappe[]
  zielId: string
  dunkel: boolean
  onOrt: (id: string) => void
  onLkw: () => void
}

export function Karte({ lkw, route, zielId, dunkel, onOrt, onLkw }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [groesse, setGroesse] = useState({ b: 0, h: 0 })
  const [sicht, setSicht] = useState<Sicht | null>(null)
  const finger = useRef(new Map<number, { x: number; y: number }>())
  const bewegt = useRef(0)

  useEffect(() => {
    const el = canvas.current!.parentElement!
    const beobachter = new ResizeObserver(() => setGroesse({ b: el.clientWidth, h: el.clientHeight }))
    beobachter.observe(el)
    return () => beobachter.disconnect()
  }, [])

  // Erste Ansicht: ganz Europa
  useEffect(() => {
    if (sicht || !groesse.b || !groesse.h) return
    const [x1, y1] = welt([-11, 61]), [x2, y2] = welt([30, 36])
    setSicht({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, z: Math.min(groesse.b / (x2 - x1), groesse.h / (y2 - y1)) })
  }, [groesse, sicht])

  const zoom = (faktor: number, px = groesse.b / 2, py = groesse.h / 2) =>
    setSicht((s) => {
      if (!s) return s
      const z = Math.max(400, Math.min(60000, s.z * faktor))
      const dx = px - groesse.b / 2, dy = py - groesse.h / 2
      return { z, x: s.x + dx / s.z - dx / z, y: s.y + dy / s.z - dy / z }
    })

  useEffect(() => {
    const el = canvas.current!
    const rad = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', rad, { passive: false })
    return () => el.removeEventListener('wheel', rad)
  })

  useEffect(() => {
    const el = canvas.current
    if (!el || !sicht) return
    const dpr = window.devicePixelRatio || 1
    const { b, h } = groesse
    if (el.width !== Math.round(b * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(b * dpr)
      el.height = Math.round(h * dpr)
    }
    const c = el.getContext('2d')!
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    const stil = getComputedStyle(el)
    const farbe = (n: string) => stil.getPropertyValue(n).trim()
    const px = ([x, y]: Punkt): Punkt => [(x - sicht.x) * sicht.z + b / 2, (y - sicht.y) * sicht.z + h / 2]
    const pfad = (p: Punkt[]) => p.forEach((q, i) => (i ? c.lineTo(...px(q)) : c.moveTo(...px(q))))

    c.fillStyle = farbe('--meer')
    c.fillRect(0, 0, b, h)
    c.beginPath()
    for (const ring of LAND) pfad(ring), c.closePath()
    c.fillStyle = farbe('--land')
    c.fill()
    c.strokeStyle = farbe('--grenze')
    c.lineWidth = 1
    c.stroke()

    for (const faehre of [false, true]) {
      c.beginPath()
      for (const w of WEGE) if (w.faehre === faehre) pfad(w.linie)
      c.setLineDash(faehre ? [4, 4] : [])
      c.strokeStyle = farbe('--strasse')
      c.lineWidth = sicht.z > 6000 ? 1.6 : 1
      c.stroke()
    }
    c.setLineDash([])

    if (route.length) {
      c.beginPath()
      for (const e of route) pfad(etappenLinie(e).map(welt))
      c.strokeStyle = farbe('--route')
      c.lineWidth = 3.5
      c.lineJoin = 'round'
      c.stroke()
    }

    c.font = '12px system-ui, sans-serif'
    c.textBaseline = 'middle'
    const belegt: [number, number, number, number][] = []
    const rang = (id: string) => (id === zielId ? 0 : WICHTIG.has(id) ? 1 : MITTEL.has(id) ? 2 : 3)
    for (const o of [...PUNKTE].sort((a, z) => rang(a.id) - rang(z.id))) {
      const [x, y] = px(o.w)
      if (x < -50 || y < -20 || x > b + 50 || y > h + 20) continue
      c.fillStyle = farbe(o.id === zielId ? '--route' : '--ort')
      c.beginPath()
      c.arc(x, y, o.id === zielId ? 6 : sicht.z > 14000 ? 3.5 : 2.2, 0, 7)
      c.fill()
      const r = rang(o.id)
      if (!(r <= 1 || (r === 2 && sicht.z > 5500) || sicht.z > 16000)) continue
      const text = (ZEICHEN[o.art] ? ZEICHEN[o.art] + ' ' : '') + o.name
      const kasten: [number, number, number, number] = [x + 6, y - 8, x + 8 + c.measureText(text).width, y + 8]
      if (belegt.some((k) => kasten[0] < k[2] && kasten[2] > k[0] && kasten[1] < k[3] && kasten[3] > k[1])) continue
      belegt.push(kasten)
      c.lineWidth = 3
      c.strokeStyle = farbe('--land')
      c.strokeText(text, x + 7, y)
      c.fillStyle = farbe('--text')
      c.fillText(text, x + 7, y)
    }

    // LKW: eigenes Symbol (Form und Beschriftung, nicht nur Farbe)
    const [x, unten] = px(welt(lkw))
    const y = unten - 20 // Schild über dem Punkt, damit der Ortsname lesbar bleibt
    c.fillStyle = farbe('--lkw')
    c.strokeStyle = farbe('--flaeche')
    c.lineWidth = 2
    c.beginPath()
    c.roundRect(x - 17, y - 11, 34, 22, 6)
    c.moveTo(x - 5, y + 11)
    c.lineTo(x, unten)
    c.lineTo(x + 5, y + 11)
    c.fill()
    c.stroke()
    c.fillStyle = farbe('--flaeche')
    c.font = 'bold 11px system-ui, sans-serif'
    c.textAlign = 'center'
    c.fillText('LKW', x, y + 0.5)
    c.textAlign = 'left'
  }, [sicht, groesse, lkw, route, zielId, dunkel])

  const relativ = (e: RPointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  function runter(e: RPointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId)
    if (!finger.current.size) bewegt.current = 0
    finger.current.set(e.pointerId, relativ(e))
  }

  function zieh(e: RPointerEvent) {
    const alt = finger.current.get(e.pointerId)
    if (!alt) return
    const neu = relativ(e)
    const andere = [...finger.current].find(([id]) => id !== e.pointerId)?.[1]
    finger.current.set(e.pointerId, neu)
    bewegt.current += Math.hypot(neu.x - alt.x, neu.y - alt.y)
    if (andere) {
      const vorher = Math.hypot(alt.x - andere.x, alt.y - andere.y)
      const jetzt = Math.hypot(neu.x - andere.x, neu.y - andere.y)
      if (vorher > 0) zoom(jetzt / vorher, (neu.x + andere.x) / 2, (neu.y + andere.y) / 2)
      bewegt.current += 10
    } else setSicht((s) => s && { ...s, x: s.x - (neu.x - alt.x) / s.z, y: s.y - (neu.y - alt.y) / s.z })
  }

  function hoch(e: RPointerEvent) {
    if (!finger.current.delete(e.pointerId) || bewegt.current > 6 || !sicht || e.type !== 'pointerup') return
    const p = relativ(e)
    // Zuerst das LKW-Schild prüfen (liegt über dem Standort).
    const [lx, ly] = welt(lkw)
    const sx = (lx - sicht.x) * sicht.z + groesse.b / 2, sy = (ly - sicht.y) * sicht.z + groesse.h / 2
    if (Math.abs(p.x - sx) < 22 && p.y > sy - 36 && p.y < sy - 6) return onLkw()
    let beste = '', abstand = 18
    for (const o of PUNKTE) {
      const d = Math.hypot((o.w[0] - sicht.x) * sicht.z + groesse.b / 2 - p.x, (o.w[1] - sicht.y) * sicht.z + groesse.h / 2 - p.y)
      if (d < abstand) (beste = o.id), (abstand = d)
    }
    if (beste) onOrt(ort(beste).id)
  }

  return (
    <div className="karte">
      <canvas ref={canvas} role="img" aria-label={T.kartenHinweis} onPointerDown={runter} onPointerMove={zieh} onPointerUp={hoch} onPointerCancel={hoch} />
      <div className="kartenknoepfe">
        <button onClick={() => zoom(1.5)} aria-label={T.vergroessern}>+</button>
        <button onClick={() => zoom(1 / 1.5)} aria-label={T.verkleinern}>−</button>
        <button onClick={() => { const [x, y] = welt(lkw); setSicht((s) => s && { x, y, z: Math.max(s.z, 5000) }) }} aria-label={T.aufLkw}>◎</button>
      </div>
      <div className="kartenquelle">© OpenStreetMap-Mitwirkende · Natural Earth</div>
    </div>
  )
}
