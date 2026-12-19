import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Box, Minus, Plus, RotateCcw, Square } from 'lucide-react'
import { PROVINCIAS } from './provincias'
import './mapa3d.css'

/**
 * España holográfica en 3D: las provincias como un plano de luz y cada dato como una columna que se levanta desde su sitio.
 * Dibujado en un canvas 2D con proyección propia (sin WebGL): se gira arrastrando, se inclina, se acerca y, al tocar una columna,
 * la cámara vuela hasta ella y sale su ficha. Canarias va en recuadro, como en los demás mapas.
 * Con «reducir movimiento» no gira solo ni anima la subida; todo lo demás funciona igual.
 */
export type Punto3D = {
  id: string; lon: number; lat: number
  /** altura de 0 a 1 */
  h: number
  /** parte llena de la columna, de 0 a 1 (embalses); sin ella, la columna va entera */
  lleno?: number
  color: string; n: string
}
type Props = {
  puntos: Punto3D[]; etiqueta: string; alto?: number; acento?: string
  sel?: string | null; onSel?: (id: string | null) => void
  ficha?: (p: Punto3D) => ReactNode
  leyenda?: ReactNode
  /** factor de altura de las columnas (1 = un tercio del ancho de España) */
  altura?: number
  /** la leyenda solo en pantallas anchas (cuando la página ya tiene chips con lo mismo) */
  leyendaSoloAncha?: boolean
}

// ── Plano: longitud y latitud a unidades del mapa (España peninsular cabe en ±1); Canarias, desplazada al recuadro ──
const LON0 = -3.7, LAT0 = 40.1, KX = Math.cos((LAT0 * Math.PI) / 180) / 7.2, KZ = 1 / 7.2
const CAN = (lon: number, lat: number) => lat < 30 && lon < -12.5
export const plano = (lon: number, lat: number): [number, number] => {
  if (CAN(lon, lat)) { lon += 7.6; lat += 7.7 }
  return [(lon - LON0) * KX, -(lat - LAT0) * KZ]
}
/** Contornos de provincias aligerados (un vértice cada ~5 km) y ya en el plano. */
const CONTORNOS: [number, number][][] = (() => {
  const out: [number, number][][] = []
  for (const f of PROVINCIAS.features) {
    const g = f.geometry as { type: string; coordinates: number[][][] | number[][][][] }
    const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as number[][][][]
    for (const poly of polys) {
      const ring = poly[0]; if (!ring || ring.length < 4) continue
      const r: [number, number][] = []; let last: [number, number] | null = null
      for (const [lon, lat] of ring) { const p = plano(lon, lat); if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.007) { r.push(p); last = p } }
      if (r.length > 2) out.push(r)
    }
  }
  return out
})()
const RECUADRO: [number, number][] = (() => { const a = plano(-18.4, 27.5), b = plano(-13.2, 29.5); return [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]] })()

const reducido = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function Mapa3D({ puntos, etiqueta, alto = 520, acento = '#3fe6ff', sel: selExt, onSel, ficha, leyenda, altura = 1, leyendaSoloAncha }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null), caja = useRef<HTMLDivElement>(null)
  const [selInt, setSelInt] = useState<string | null>(null)
  const sel = selExt !== undefined ? selExt : selInt
  const elegir = (id: string | null) => { if (onSel) onSel(id); else setSelInt(id) }
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null)
  const [plano2D, setPlano2D] = useState(false)
  // cámara: giro, inclinación, zoom y centro, con valores objetivo hacia los que se suaviza
  const cam = useRef({ yaw: -0.35, pitch: 0.95, zoom: 1, cx: 0, cz: 0, t: { yaw: -0.35, pitch: 0.95, zoom: 1, cx: 0, cz: 0 }, quieto: 0 })
  const pts = useRef(puntos); pts.current = puntos
  const selR = useRef(sel); selR.current = sel
  const nacido = useRef(0)
  const proyectados = useRef<{ id: string; x: number; y: number; bx: number; by: number }[]>([])
  const p2d = useRef(plano2D); p2d.current = plano2D
  const hovR = useRef<string | null>(null); hovR.current = hover?.id ?? null

  // al elegir un punto, la cámara vuela hasta él y se acerca
  useEffect(() => {
    const c = cam.current
    const p = sel ? puntos.find(q => q.id === sel) : null
    if (p) { const [x, z] = plano(p.lon, p.lat); c.t.cx = x; c.t.cz = z; c.t.zoom = Math.max(c.t.zoom, 1.7) }
    else { c.t.cx = 0; c.t.cz = 0 }
  }, [sel, puntos])
  useEffect(() => { nacido.current = performance.now() }, [puntos])
  useEffect(() => { cam.current.t.pitch = plano2D ? 0.02 : 0.95 }, [plano2D])

  useEffect(() => {
    const cv = lienzo.current!, ctx = cv.getContext('2d')!
    let raf = 0, vivo = true, W = 0, H = 0, dpr = 1, last = 0
    const quieto = reducido()
    const medir = () => { const b = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = b.width; H = b.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
    medir()
    const ro = new ResizeObserver(medir); ro.observe(cv)

    const dibuja = (ms: number) => {
      const c = cam.current, t = c.t
      // suavizado y giro lento cuando nadie toca
      const a = 0.12
      if (!quieto && ms - c.quieto > 6000 && !selR.current && !p2d.current) t.yaw += 0.0016
      c.yaw += (t.yaw - c.yaw) * a; c.pitch += (t.pitch - c.pitch) * a; c.zoom += (t.zoom - c.zoom) * a; c.cx += (t.cx - c.cx) * a; c.cz += (t.cz - c.cz) * a
      const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch)
      const S = Math.min(W * (W < 600 ? 0.8 : 0.6), H * 0.88) * c.zoom, ox = W / 2, oy = H * (0.44 + 0.06 * sp)
      const P = (x: number, y: number, z: number): [number, number, number] => {
        x -= c.cx; z -= c.cz
        const X = x * cy - z * sy, Z = x * sy + z * cy
        const d = Z * sp + y * cp, k = 3.2 / (3.2 - d * 0.9 * Math.min(1.6, c.zoom))
        return [ox + X * S * k, oy + (Z * cp - y * sp) * S * k, d]
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)

      // suelo: rejilla y anillos de luz
      ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(120, 210, 255, 0.07)'
      ctx.beginPath()
      for (let i = -12; i <= 12; i++) { const g = i * 0.12; let p = P(g, 0, -1.5), q = P(g, 0, 1.5); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); p = P(-1.5, 0, g); q = P(1.5, 0, g); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]) }
      ctx.stroke()
      // barrido: una franja que recorre el mapa de norte a sur
      const barre = quieto ? -9 : ((ms / 5200) % 1) * 2.6 - 1.3

      // provincias: relleno muy tenue y contorno de luz; lo que pasa bajo el barrido brilla más
      ctx.fillStyle = 'rgba(40, 150, 210, 0.13)'
      ctx.strokeStyle = acento
      ctx.globalAlpha = 0.55
      ctx.beginPath()
      for (const r of CONTORNOS) { r.forEach(([x, z], i) => { const p = P(x, 0, z); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]) }); ctx.closePath() }
      ctx.fill(); ctx.stroke()
      ctx.globalAlpha = 0.9; ctx.lineWidth = 1.4
      ctx.beginPath()
      for (const r of CONTORNOS) { let dentro = false; r.forEach(([x, z]) => { const near = Math.abs(z - barre) < 0.05; const p = P(x, 0, z); if (near && dentro) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); dentro = near }) }
      ctx.stroke()
      ctx.globalAlpha = 0.35; ctx.setLineDash([4, 4]); ctx.lineWidth = 1
      ctx.beginPath(); RECUADRO.forEach(([x, z], i) => { const p = P(x, 0, z); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]) }); ctx.closePath(); ctx.stroke()
      ctx.setLineDash([]); ctx.globalAlpha = 1

      // columnas: de lejos a cerca, con subida escalonada al aparecer
      const edad = quieto ? 9e9 : ms - nacido.current
      const lista = pts.current.map(p => {
        const [x, z] = plano(p.lon, p.lat), b = P(x, 0, z)
        return { p, x, z, b, d: b[2] }
      }).sort((m, n) => m.d - n.d)
      const H0 = 0.42 * altura, out: typeof proyectados.current = []
      ctx.globalCompositeOperation = 'lighter'
      for (const it of lista) {
        const { p, x, z, b } = it
        const ret = Math.min(1, Math.max(0, (edad - Math.hypot(x, z) * 500) / 900)), sube = 1 - (1 - ret) ** 3
        const h = Math.max(0.004, p.h * H0 * sube), top = P(x, h, z)
        const on = selR.current === p.id, hov = hovR.current === p.id
        const w = Math.max(1.4, Math.min(6, 1.3 * (S / 260) ** 0.7)) * (on ? 1.6 : 1)
        // halo
        ctx.strokeStyle = p.color; ctx.lineCap = 'round'
        ctx.globalAlpha = on || hov ? 0.35 : 0.16; ctx.lineWidth = w * 3.2
        ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(top[0], top[1]); ctx.stroke()
        if (p.lleno != null) {
          // embalse: la columna entera es la capacidad (tenue) y el agua sube hasta su nivel
          ctx.globalAlpha = 0.28; ctx.lineWidth = w
          ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(top[0], top[1]); ctx.stroke()
          const f = P(x, h * Math.max(0, Math.min(1, p.lleno)), z)
          ctx.globalAlpha = 0.95; ctx.lineWidth = w
          ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(f[0], f[1]); ctx.stroke()
        } else {
          ctx.globalAlpha = on || hov ? 1 : 0.85; ctx.lineWidth = w
          ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(top[0], top[1]); ctx.stroke()
        }
        // remate y huella en el suelo
        ctx.globalAlpha = on ? 1 : 0.7; ctx.fillStyle = p.color
        ctx.beginPath(); ctx.arc(top[0], top[1], w * 0.85, 0, Math.PI * 2); ctx.fill()
        ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.ellipse(b[0], b[1], w * 1.6, w * 1.6 * Math.max(0.25, Math.cos(c.pitch)), 0, 0, Math.PI * 2); ctx.fill()
        if (on && !quieto) { const r = ((ms / 900) % 1); ctx.globalAlpha = 0.6 * (1 - r); ctx.strokeStyle = p.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(b[0], b[1], 6 + r * 26, (6 + r * 26) * Math.max(0.25, Math.cos(c.pitch)), 0, 0, Math.PI * 2); ctx.stroke() }
        out.push({ id: p.id, x: top[0], y: top[1], bx: b[0], by: b[1] })
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
      proyectados.current = out
    }
    const bucle = (ms: number) => { if (!vivo) return; if (ms - last > 30) { last = ms; dibuja(ms) } raf = requestAnimationFrame(bucle) }
    raf = requestAnimationFrame(bucle)
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && vivo) raf = requestAnimationFrame(bucle) }
    document.addEventListener('visibilitychange', vis)
    return () => { vivo = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis) }
  }, [altura, acento])

  // ── gestos: arrastrar gira e inclina; rueda o pellizco acercan; tocar elige ──
  const gesto = useRef<{ x: number; y: number; movido: boolean; id: number; tipo: string } | null>(null)
  const toques = useRef(new Map<number, { x: number; y: number }>()), pinza = useRef<number | null>(null)
  const cercano = (x: number, y: number) => {
    let best: string | null = null, bd = 18
    for (const q of proyectados.current) {
      // distancia al segmento base-remate de la columna
      const vx = q.x - q.bx, vy = q.y - q.by, L = vx * vx + vy * vy || 1, u = Math.max(0, Math.min(1, ((x - q.bx) * vx + (y - q.by) * vy) / L))
      const d = Math.hypot(x - (q.bx + vx * u), y - (q.by + vy * u)); if (d < bd) { bd = d; best = q.id }
    }
    return best
  }
  const xy = (e: React.PointerEvent) => { const b = lienzo.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
  const abajo = (e: React.PointerEvent) => {
    toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    gesto.current = { x: e.clientX, y: e.clientY, movido: false, id: e.pointerId, tipo: e.pointerType }
    cam.current.quieto = performance.now()
    if (e.pointerType === 'mouse') (e.target as Element).setPointerCapture?.(e.pointerId)
  }
  const mueve = (e: React.PointerEvent) => {
    const c = cam.current
    if (toques.current.has(e.pointerId)) toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (toques.current.size === 2) { // pellizco
      const [a, b] = [...toques.current.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinza.current) c.t.zoom = Math.max(0.7, Math.min(6, c.t.zoom * (d / pinza.current)))
      pinza.current = d; if (gesto.current) gesto.current.movido = true; c.quieto = performance.now(); return
    }
    const g = gesto.current
    if (g && toques.current.has(e.pointerId)) {
      const dx = e.clientX - g.x, dy = e.clientY - g.y
      if (Math.abs(dx) + Math.abs(dy) > 4) g.movido = true
      if (g.movido) {
        c.t.yaw += dx * 0.006
        if (g.tipo === 'mouse' && !p2d.current) c.t.pitch = Math.max(0.05, Math.min(1.25, c.t.pitch - dy * 0.004))
        g.x = e.clientX; g.y = e.clientY; c.quieto = performance.now()
      }
      return
    }
    if (e.pointerType === 'mouse') { const p = xy(e), id = cercano(p.x, p.y); setHover(h => (id ? (h?.id === id && Math.abs(h.x - p.x) < 2 ? h : { id, ...p }) : null)) }
  }
  const arriba = (e: React.PointerEvent) => {
    const g = gesto.current; toques.current.delete(e.pointerId); if (toques.current.size < 2) pinza.current = null
    if (g && g.id === e.pointerId && !g.movido) { const p = xy(e); elegir(cercano(p.x, p.y)) }
    gesto.current = null
  }
  // la rueda solo acerca con el ratón encima y sin robar el desplazamiento de la página: se usa con Ctrl o con los botones
  const zoom = (f: number) => { const c = cam.current; c.t.zoom = Math.max(0.7, Math.min(6, c.t.zoom * f)); c.quieto = performance.now() }
  useEffect(() => {
    const el = lienzo.current!; const w = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12) } }
    el.addEventListener('wheel', w, { passive: false }); return () => el.removeEventListener('wheel', w)
  }, [])
  const reset = () => { const c = cam.current; Object.assign(c.t, { yaw: -0.35, pitch: plano2D ? 0.02 : 0.95, zoom: 1, cx: 0, cz: 0 }); elegir(null) }
  const p = useMemo(() => (sel ? puntos.find(q => q.id === sel) ?? null : null), [sel, puntos])
  const hp = hover ? puntos.find(q => q.id === hover.id) : null
  return (
    <div className="m3d" ref={caja} style={{ ['--m3d' as string]: acento, height: alto || '100%' }}>
      <canvas ref={lienzo} role="img" aria-label={etiqueta} onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={arriba} onPointerLeave={() => setHover(null)} />
      <div className="m3d-mandos">
        <button onClick={() => zoom(1.3)} aria-label="Acercar"><Plus size={17} /></button>
        <button onClick={() => zoom(1 / 1.3)} aria-label="Alejar"><Minus size={17} /></button>
        <button onClick={() => setPlano2D(v => !v)} aria-label={plano2D ? 'Ver en 3D' : 'Ver desde arriba'} aria-pressed={plano2D}>{plano2D ? <Box size={17} /> : <Square size={17} />}</button>
        <button onClick={reset} aria-label="Volver a toda España"><RotateCcw size={17} /></button>
      </div>
      {leyenda && <div className={`m3d-ley ${leyendaSoloAncha ? 'is-ancha' : ''}`}>{leyenda}</div>}
      {hp && !p && <div className="m3d-tip" style={{ left: Math.min(hover!.x + 12, (caja.current?.clientWidth ?? 600) - 200), top: hover!.y + 12 }}>{hp.n}</div>}
      {p && <div className="m3d-ficha" role="status">
        <button className="m3d-x" onClick={() => elegir(null)} aria-label="Cerrar">×</button>
        {ficha ? ficha(p) : <b>{p.n}</b>}
      </div>}
      <p className="m3d-ayuda">Arrastra para girar{' '}· toca una columna para ir a ella{' '}· Ctrl + rueda o pellizca para acercar</p>
    </div>
  )
}
