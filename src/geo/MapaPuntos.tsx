import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { geoConicConformalSpain } from 'd3-composite-projections'
import { geoPath } from 'd3-geo'
import { useInView, useWidth } from '../graficos/util'
import { PROVINCIAS } from './provincias'
import './mapa-puntos.css'

export type Punto = { id: string; lon: number; lat: number; r: number; color: string; n: string; sub?: ReactNode; año?: number | null; forma?: 'circulo' | 'rombo' }
type Ref = { carreteras: { t: number; l: [number, number][] }[]; ciudades: { n: string; x: number; y: number; pob: number }[] }
let refCache: Promise<Ref | null> | null = null
const cargarRef = () => (refCache ??= fetch('../agua/data/referencia.json').then(r => (r.ok ? r.json() : null)).catch(() => null))

/**
 * España con sus provincias en tenue, las autovías de fondo y encima puntos tocables (parques, monumentos…).
 * `hasta` oculta los puntos con año posterior: con un deslizador se ve cómo se van sumando.
 * Los puntos aparecen con un pequeño salto al entrar en pantalla; tocar uno abre su ficha.
 */
export function MapaPuntos({ puntos, hasta, titulo, sel, onSel, alto = 0.78, ciudades = true }: {
  puntos: Punto[]; hasta?: number; titulo: string; sel?: string | null; onSel?: (id: string | null) => void; alto?: number; ciudades?: boolean
}) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [vref, visto] = useInView<HTMLDivElement>()
  const [fondo, setFondo] = useState<Ref | null>(null)
  const [selLocal, setSelLocal] = useState<string | null>(null), [hover, setHover] = useState<string | null>(null)
  const elegido = sel !== undefined ? sel : selLocal
  const elegir = (id: string | null) => (onSel ? onSel(id) : setSelLocal(id))
  useEffect(() => { cargarRef().then(setFondo) }, [])
  const W = Math.max(300, w || 720), H = Math.round(W * alto)
  const { path, proj } = useMemo(() => {
    const proj = geoConicConformalSpain().fitExtent([[8, 8], [W - 8, H - 8]], PROVINCIAS as never)
    return { proj, path: geoPath(proj) }
  }, [W, H])
  const provs = useMemo(() => PROVINCIAS.features.map(f => path(f as never) ?? ''), [path])
  const carreteras = useMemo(() => fondo ? fondo.carreteras.map(c => path({ type: 'LineString', coordinates: c.l } as never) ?? '').join('') : '', [fondo, path])
  const k = Math.sqrt(W / 720)
  const vis = puntos.filter(p => hasta == null || p.año == null || p.año <= hasta)
  const pos = (p: Punto) => proj([p.lon, p.lat]) as [number, number] | null
  const visto2 = elegido ?? hover
  const s = visto2 ? puntos.find(p => p.id === visto2) : null
  const sp = s ? pos(s) : null
  return (
    <div className="mpu" ref={ref}>
      <div ref={vref}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titulo}: ${vis.length} puntos`} onClick={() => elegir(null)}>
          <g className="mpu-prov">{provs.map((d, i) => <path key={i} d={d} />)}</g>
          {carreteras && <path className="mpu-ctra" d={carreteras} />}
          <path className="mpu-canarias" d={(proj as unknown as { getCompositionBorders: () => string }).getCompositionBorders()} />
          {ciudades && fondo?.ciudades.filter(c => c.pob > 400000).map(c => { const q = proj([c.x, c.y]); return q && <g key={c.n} className="mpu-ciu" transform={`translate(${q[0]},${q[1]})`}><circle r={1.6} /><text x={4} y={3}>{c.n}</text></g> })}
          {[...vis].sort((a, b) => b.r - a.r).map((p, i) => { const q = pos(p); if (!q) return null; const r = Math.max(2.2, p.r * k); const on = elegido === p.id; return (
            <g key={p.id} className={`mpu-p ${on ? 'is-on' : ''} ${elegido && !on ? 'is-off' : ''}`} transform={`translate(${q[0]},${q[1]})`}
              onClick={e => { e.stopPropagation(); elegir(on ? null : p.id) }} role="button" tabIndex={0} aria-label={p.n}
              onPointerEnter={e => e.pointerType === 'mouse' && setHover(p.id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(p.id)} onBlur={() => setHover(null)}
              onKeyDown={e => { if (e.key === 'Enter') elegir(on ? null : p.id) }}>
              <g className={visto ? 'mpu-in' : 'mpu-pre'} style={{ animationDelay: `${Math.min(i, 60) * 18}ms` }}>
                <circle r={r + 9} className="mpu-hit" />
                {p.forma === 'rombo' ? <rect x={-r} y={-r} width={r * 2} height={r * 2} transform="rotate(45)" fill={p.color} /> : <circle r={r} fill={p.color} />}
              </g>
            </g>
          ) })}
        </svg>
        {s && sp && (
          <div className={`mpu-ficha ${sp[1] < 110 ? 'is-abajo' : ''}`} style={{ left: Math.min(Math.max(sp[0], 110), W - 110), top: sp[1] }} role="status">
            <b>{s.n}</b>{s.sub && <span>{s.sub}</span>}
          </div>
        )}
      </div>
    </div>
  )
}
