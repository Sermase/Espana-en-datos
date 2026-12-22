import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { select } from 'd3-selection'
import 'd3-transition'
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import { Box, Minus, Plus, Undo2 } from 'lucide-react'
import { CONTENIDO, SHAPES, project } from '../agua/geo'
import { reduced } from '../graficos/util'
import { nf } from '../graficos'
import './mapa-centrales.css'

/**
 * Las centrales sobre el mismo mapa de Caudal (Agua): la silueta con relieve, las comunidades, los ríos, Canarias
 * en su recuadro. Cada central es un punto de luz del color de su tecnología y del tamaño de su potencia.
 * Se arrastra y se acerca como en Embalses; tocar una central la centra y la ficha sale en el panel.
 */
export type PuntoCentral = { id: string; n: string; lon: number; lat: number; mw: number; color: string; pulso?: boolean }
export type Red = { km: Record<string, number>; lineas: Record<'400' | '220', [number, number][][]> }

const PAD = 14
const [[X0, Y0], [X1, Y1]] = CONTENIDO
const VB = { x: X0 - PAD, y: Y0 - PAD, w: X1 - X0 + PAD * 2, h: Y1 - Y0 + PAD * 2 }

const Fondo = memo(function Fondo({ rios }: { rios: boolean }) {
  const contorno = SHAPES.landProv
  return <>
    <path d={contorno} className="mc-side" transform="translate(0 9)" />
    <path d={contorno} className="mc-side2" transform="translate(0 4)" />
    {SHAPES.ccaa.map(r => <path key={r.name} d={r.d} className="mc-region" />)}
    <path d={contorno} className="mc-glow" />
    <path d={contorno} className="mc-rim" />
    {rios && <g aria-hidden className="mc-rios">
      {SHAPES.rivers.filter(r => r.o >= 5).map(r => <path key={r.o} d={r.d} className={`mc-rio o${r.o}`} />)}
    </g>}
    <g className="mc-can" aria-hidden>
      <rect x={SHAPES.canarias.x} y={SHAPES.canarias.y} width={SHAPES.canarias.w} height={SHAPES.canarias.h} rx={5} />
      <text x={SHAPES.canarias.x + 7} y={SHAPES.canarias.y + 15}>Canarias</text>
    </g>
    {([['Ceuta', SHAPES.ceuta, -1], ['Melilla', SHAPES.melilla, 1]] as const).map(([n, [x, y], lado]) => (
      <g key={n} className="mc-am" transform={`translate(${x} ${y})`} aria-hidden><circle r={3.5} /><text x={lado * 7} y={3.5} textAnchor={lado < 0 ? 'end' : 'start'}>{n}</text></g>
    ))}
  </>
})

/** Líneas de 400 y 220 kV proyectadas una sola vez: un trazo por tensión. */
type PP = { orden: PuntoCentral[]; pos: Map<string, [number, number]>; esc: number; sel: string | null; radio: (mw: number) => number
  onSel: (id: string | null) => void; setHov: (h: { id: string; x: number; y: number } | null) => void }
/** Los puntos van aparte y con memo: el zoom solo los repinta al cambiar de escalón, no en cada fotograma. */
const Puntos = memo(function Puntos({ orden, pos, esc, sel, radio, onSel, setHov }: PP) {
  return <>{orden.map((p, i) => {
    const q = pos.get(p.id)!, r = radio(p.mw) * esc, on = sel === p.id, grande = p.mw >= 100
    return (
      <g key={p.id} className={`mc-p ${grande ? 'is-big' : ''} ${on ? 'is-on' : ''} ${sel && !on ? 'is-off' : ''}`} transform={`translate(${q[0]} ${q[1]})`} style={{ ['--c' as string]: p.color, ['--d' as string]: `${Math.min(i, 80) * 14}ms` }}
        role="button" tabIndex={grande || on ? 0 : -1} aria-label={`${p.n}, ${Math.round(p.mw)} MW`}
        onClick={e => { e.stopPropagation(); onSel(on ? null : p.id) }}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSel(on ? null : p.id) } }}
        onPointerMove={e => { if (e.pointerType !== 'mouse') return; const b = (e.currentTarget.ownerSVGElement!.parentElement as HTMLElement).getBoundingClientRect(); setHov({ id: p.id, x: e.clientX - b.left, y: e.clientY - b.top }) }}
        onPointerLeave={() => setHov(null)}>
        <g className={grande ? 'mc-in' : undefined}>
          {grande && <circle r={r * 1.9} className="mc-halo" />}
          {r < 6 && <circle r={r + 5 * esc} className="mc-hit" />}
          {p.pulso && <circle r={r} className="mc-pulso" />}
          <circle r={r} className="mc-disco" />
          {p.mw >= 50 && <circle r={Math.max(1.1, r * 0.34)} className="mc-nucleo" />}
          {on && <circle r={r + 5 * esc} className="mc-anillo" />}
        </g>
      </g>
    )
  })}</>
})

const Lineas = memo(function Lineas({ red }: { red: Red }) {
  const d = useMemo(() => {
    const a = (ls: [number, number][][]) => ls.map(l => l.map(([x, y], i) => { const p = project(x, y); return `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}` }).join('')).join('')
    return { 400: a(red.lineas['400'] ?? []), 220: a(red.lineas['220'] ?? []) }
  }, [red])
  return <g className="mc-red" aria-hidden>
    <path d={d[220]} className="mc-220" />
    <path d={d[400]} className="mc-400-glow" />
    <path d={d[400]} className="mc-400" />
    <path d={d[400]} className="mc-400-flujo" />
  </g>
})

export function MapaCentrales({ puntos, sel, onSel, etiqueta, tip, alto, on3D, red, rios }: {
  puntos: PuntoCentral[]; sel: string | null; onSel: (id: string | null) => void; etiqueta: string
  tip: (p: PuntoCentral) => ReactNode; alto: number; on3D?: () => void; red?: Red | null; rios: boolean
}) {
  const svgR = useRef<SVGSVGElement>(null), zR = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const [t, setT] = useState<ZoomTransform>(zoomIdentity), [mueve, setMueve] = useState(false)
  const [hov, setHov] = useState<{ id: string; x: number; y: number } | null>(null)
  const max = useMemo(() => Math.max(1, ...puntos.map(p => p.mw)), [puntos])
  const pos = useMemo(() => new Map(puntos.map(p => [p.id, project(p.lon, p.lat)])), [puntos])
  const radio = useCallback((mw: number) => 1.6 + 15 * Math.sqrt(mw / max), [max])

  useEffect(() => {
    const svg = svgR.current!
    const z = d3zoom<SVGSVGElement, unknown>().scaleExtent([1, 14])
      .translateExtent([[VB.x - 60, VB.y - 60], [VB.x + VB.w + 60, VB.y + VB.h + 60]])
      .filter(e => (e.type === 'wheel' ? e.ctrlKey || e.metaKey : !e.button))
      .on('start', () => setMueve(true)).on('end', () => setMueve(false))
      .on('zoom', e => { setT(e.transform); setHov(null) })
    zR.current = z
    select(svg).call(z).on('dblclick.zoom', null)
    return () => { select(svg).on('.zoom', null) }
  }, [])

  const ir = (k: number | null, centro?: [number, number]) => {
    const svg = svgR.current, z = zR.current
    if (!svg || !z) return
    const s = select(svg).transition().duration(reduced() ? 0 : 750)
    if (k == null) { s.call(z.transform, zoomIdentity); return }
    if (centro) s.call(z.transform, zoomIdentity.translate(VB.x + VB.w / 2, VB.y + VB.h * (innerWidth < 900 ? 0.34 : 0.5)).scale(k).translate(-centro[0], -centro[1]))
    else s.call(z.scaleBy, k)
  }
  // al elegir una central (desde el mapa, la lista o las barras) el mapa vuela hasta ella
  useEffect(() => { if (sel) { const q = pos.get(sel); if (q) ir(Math.max(t.k, 3.2), q) } }, [sel]) // eslint-disable-line react-hooks/exhaustive-deps

  const k = t.k, kq = Math.pow(2, Math.round(Math.log2(k) * 4) / 4), esc = 1 / Math.pow(kq, 0.72)
  // cuántas unidades del dibujo mide un píxel: en el móvil el mapa se encoge y sin esto los nombres quedaban en 4 px
  const [upx, setUpx] = useState(1)
  useEffect(() => { const el = svgR.current; if (!el) return; const ro = new ResizeObserver(([e]) => setUpx(Math.max(1, Math.max(VB.w / (e.contentRect.width || VB.w), VB.h / (e.contentRect.height || VB.h))))); ro.observe(el); return () => ro.disconnect() }, [])
  const orden = useMemo(() => [...puntos].sort((a, b) => b.mw - a.mw), [puntos])
  // nombres: los mayores de lejos y más cuanto más cerca
  const minEtq = k < 1.6 ? orden[5]?.mw ?? Infinity : k < 3 ? orden[14]?.mw ?? 0 : k < 6 ? 250 : 20
  const letra = 10.5 * upx / Math.max(1, k) * (k > 1 ? Math.min(k, 1.15) : 1)
  // de mayor a menor potencia; el nombre que pisaría a otro ya puesto no se escribe
  const etq = (() => {
    const cajas: [number, number, number, number][] = [], out: { p: PuntoCentral; x: number; y: number; izq: boolean }[] = []
    for (const p of [...orden.filter(p => p.id === sel), ...orden.filter(p => p.mw >= minEtq && p.id !== sel)]) {
      const q = pos.get(p.id)!, w = corto(p.n).length * letra * .62, sep = radio(p.mw) * esc + letra * .3, y = q[1] + letra * .34
      // cerca del borde derecho (y de los botones) el nombre va a la izquierda del punto
      const izq = t.applyX(q[0] + sep + w) > VB.x + VB.w - 58 * upx, x = izq ? q[0] - sep - w : q[0] + sep, c: [number, number, number, number] = [x, y - letra, x + w, y + letra * .25]
      if (cajas.some(o => c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1])) continue
      cajas.push(c); out.push({ p, x: izq ? q[0] - sep : x, y, izq })
    }
    return out
  })()
  const h = hov ? puntos.find(p => p.id === hov.id) : null
  return (
    <div className={`mc ${mueve ? 'is-moving' : ''} ${sel ? 'has-sel' : ''}`} style={{ height: alto }}>
      <svg ref={svgR} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label={etiqueta}
        onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest('.mc-fondo')) onSel(null) }}>
        <g transform={t.toString()} style={{ ['--esc' as string]: esc * upx }}>
          <g className="mc-fondo"><Fondo rios={rios} /></g>
          {red && <Lineas red={red} />}
          <g className="mc-puntos">
            <Puntos orden={orden} pos={pos} esc={esc} sel={sel} radio={radio} onSel={onSel} setHov={setHov} />
          </g>
          <g className="mc-etq" aria-hidden>
            {etq.map(({ p, x, y, izq }) => <text key={p.id} x={x} y={y} textAnchor={izq ? 'end' : 'start'} style={{ fontSize: letra }} className={p.id === sel ? 'is-on' : ''}>{corto(p.n)}</text>)}
          </g>
        </g>
      </svg>
      {h && hov && <div className="mc-tip" style={{ left: hov.x, top: hov.y }}>{tip(h)}</div>}
      <div className="mc-pad" role="toolbar" aria-label="Moverse por el mapa">
        <button onClick={() => ir(1.6)} aria-label="Acercar"><Plus size={18} /></button>
        <button onClick={() => ir(1 / 1.6)} aria-label="Alejar"><Minus size={18} /></button>
        <button onClick={() => { onSel(null); ir(null) }} aria-label="Ver España entera"><Undo2 size={18} /></button>
        {on3D && <button className="mc-3d" onClick={on3D} aria-label="Ver las centrales en 3D"><Box size={18} /><span>3D</span></button>}
      </div>
      {red && <div className="mc-leyenda" aria-hidden><span><i />Red de 400 kV · {nf(Math.round(red.km['400'] / 100) * 100)} km</span><span><i className="v220" />Red de 220 kV · {nf(Math.round(red.km['220'] / 100) * 100)} km</span></div>}
      <p className="mc-ayuda">{matchMedia('(pointer: coarse)').matches ? 'Arrastra para moverte · pellizca para acercar · toca una central' : 'Arrastra para moverte · Ctrl + rueda para acercar · pincha una central'}</p>
    </div>
  )
}

/** «Central nuclear de Almaraz» → «Almaraz», «Central Tèrmica de Cicle Combinat Sant Adrià» → «Sant Adrià»: en el mapa sobra el tipo, que ya dice el color. */
const TIPO = /^(central|centrale|parque|planta|complejo|presa|embalse|salto|aprovechamiento|psfv|pfv|fotovoltaic[oa]|termosolar|solar|e[oóò]lic[oa]?|hidroel[eéè]ctrica|hidr[aá]ulica|t[eéè]rmica|nuclear|ciclo combinado|cicle combinat|bombeo|biomasa|fv|sfv)\s+/i
export const corto = (n: string) => {
  let s = n, quitado = false
  for (let i = 0; i < 8; i++) {
    const m = s.match(TIPO) ?? (quitado ? s.match(/^(de|del|d')\s*/i) : null)
    if (!m) break
    s = s.slice(m[0].length); quitado = true
  }
  return s.length > 2 && !/^sin nombre/i.test(s) ? s : n
}
