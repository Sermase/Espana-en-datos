import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { select } from 'd3-selection'
import 'd3-transition'
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import { Box, Minus, Plus, Undo2 } from 'lucide-react'
import { CONTENIDO, SHAPES, project } from '../agua/geo'
import { reduced } from '../graficos/util'
import './mapa-centrales.css'

/**
 * Las centrales sobre el mismo mapa de Caudal (Agua): la silueta con relieve, las comunidades, los ríos, Canarias
 * en su recuadro. Cada central es un punto de luz del color de su tecnología y del tamaño de su potencia.
 * Se arrastra y se acerca como en Embalses; tocar una central la centra y la ficha sale en el panel.
 */
export type PuntoCentral = { id: string; n: string; lon: number; lat: number; mw: number; color: string; pulso?: boolean }

const PAD = 14
const [[X0, Y0], [X1, Y1]] = CONTENIDO
const VB = { x: X0 - PAD, y: Y0 - PAD, w: X1 - X0 + PAD * 2, h: Y1 - Y0 + PAD * 2 }

const Fondo = memo(function Fondo() {
  const contorno = SHAPES.landProv
  return <>
    <path d={contorno} className="mc-side" transform="translate(0 9)" />
    <path d={contorno} className="mc-side2" transform="translate(0 4)" />
    {SHAPES.ccaa.map(r => <path key={r.name} d={r.d} className="mc-region" />)}
    <path d={contorno} className="mc-glow" />
    <path d={contorno} className="mc-rim" />
    <g aria-hidden>
      {SHAPES.rivers.filter(r => r.o >= 5).map(r => <path key={r.o} d={r.d} className={`mc-rio o${r.o}`} />)}
    </g>
    <g className="mc-can" aria-hidden>
      <rect x={SHAPES.canarias.x} y={SHAPES.canarias.y} width={SHAPES.canarias.w} height={SHAPES.canarias.h} rx={5} />
      <text x={SHAPES.canarias.x + 7} y={SHAPES.canarias.y + 15}>Canarias</text>
    </g>
    {([['Ceuta', SHAPES.ceuta, -1], ['Melilla', SHAPES.melilla, 1]] as const).map(([n, [x, y], lado]) => (
      <g key={n} className="mc-am" transform={`translate(${x} ${y})`} aria-hidden><circle r={3.5} /><text x={lado * 7} y={3.5} textAnchor={lado < 0 ? 'end' : 'start'}>{n}</text></g>
    ))}
  </>
})

export function MapaCentrales({ puntos, sel, onSel, etiqueta, tip, alto, on3D }: {
  puntos: PuntoCentral[]; sel: string | null; onSel: (id: string | null) => void; etiqueta: string
  tip: (p: PuntoCentral) => ReactNode; alto: number; on3D?: () => void
}) {
  const svgR = useRef<SVGSVGElement>(null), zR = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const [t, setT] = useState<ZoomTransform>(zoomIdentity), [mueve, setMueve] = useState(false)
  const [hov, setHov] = useState<{ id: string; x: number; y: number } | null>(null)
  const max = useMemo(() => Math.max(1, ...puntos.map(p => p.mw)), [puntos])
  const pos = useMemo(() => new Map(puntos.map(p => [p.id, project(p.lon, p.lat)])), [puntos])
  const radio = (mw: number) => 2.2 + 15 * Math.sqrt(mw / max)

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

  const k = t.k, esc = 1 / Math.pow(k, 0.72)
  const orden = useMemo(() => [...puntos].sort((a, b) => b.mw - a.mw), [puntos])
  // nombres: los mayores de lejos y más cuanto más cerca
  const minEtq = k < 1.6 ? orden[5]?.mw ?? Infinity : k < 3 ? orden[14]?.mw ?? 0 : k < 6 ? 250 : 0
  const h = hov ? puntos.find(p => p.id === hov.id) : null
  return (
    <div className={`mc ${mueve ? 'is-moving' : ''} ${sel ? 'has-sel' : ''}`} style={{ height: alto }}>
      <svg ref={svgR} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label={etiqueta}
        onClick={e => { if (e.target === e.currentTarget || (e.target as Element).closest('.mc-fondo')) onSel(null) }}>
        <g transform={t.toString()}>
          <g className="mc-fondo"><Fondo /></g>
          <g className="mc-puntos">
            {orden.map((p, i) => {
              const q = pos.get(p.id)!, r = radio(p.mw) * esc, on = sel === p.id
              return (
                <g key={p.id} className={`mc-p ${on ? 'is-on' : ''} ${sel && !on ? 'is-off' : ''}`} transform={`translate(${q[0]} ${q[1]})`} style={{ ['--c' as string]: p.color, ['--d' as string]: `${Math.min(i, 80) * 14}ms` }}
                  role="button" tabIndex={0} aria-label={`${p.n}, ${Math.round(p.mw)} MW`}
                  onClick={e => { e.stopPropagation(); onSel(on ? null : p.id) }}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSel(on ? null : p.id) } }}
                  onPointerMove={e => { if (e.pointerType !== 'mouse') return; const b = (e.currentTarget.ownerSVGElement!.parentElement as HTMLElement).getBoundingClientRect(); setHov({ id: p.id, x: e.clientX - b.left, y: e.clientY - b.top }) }}
                  onPointerLeave={() => setHov(null)}>
                  <g className="mc-in">
                    <circle r={r * 1.9} className="mc-halo" />
                    <circle r={r + 6 * esc} className="mc-hit" />
                    {p.pulso && <circle r={r} className="mc-pulso" />}
                    <circle r={r} className="mc-disco" />
                    <circle r={Math.max(1.1, r * 0.34)} className="mc-nucleo" />
                    {on && <circle r={r + 5 * esc} className="mc-anillo" />}
                  </g>
                </g>
              )
            })}
          </g>
          <g className="mc-etq" aria-hidden>
            {orden.filter(p => p.mw >= minEtq || p.id === sel).map(p => {
              const q = pos.get(p.id)!, r = radio(p.mw) * esc
              return <text key={p.id} x={q[0] + r + 3 * esc} y={q[1] + 3.6 * esc} style={{ fontSize: 10.5 * esc }} className={p.id === sel ? 'is-on' : ''}>{corto(p.n)}</text>
            })}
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
      <p className="mc-ayuda">{matchMedia('(pointer: coarse)').matches ? 'Arrastra para moverte · pellizca para acercar · toca una central' : 'Arrastra para moverte · Ctrl + rueda para acercar · pincha una central'}</p>
    </div>
  )
}

/** «Central nuclear de Almaraz» → «Almaraz»: en el mapa sobra el tipo, que ya dice el color. */
export const corto = (n: string) => n.replace(/^(Presa|Salto|Aprovechamiento)\s+(de(l)?\s+(la\s+|los\s+|las\s+|el\s+)?)/i, '').replace(/^(Central|Centrale|Parque|Planta|Complejo)\s+(t[eé]rmica|nuclear|hidroel[eé]ctrica|hidr[aá]ulica|de ciclo combinado|e[oó]lic[oa]|solar|termosolar|fotovoltaica|de bombeo|de biomasa|el[eé]ctrica)?\s*(de\s+(la\s+|los\s+|las\s+|el\s+)?|del\s+)?/i, '').replace(/^Embalse de /i, '') || n
