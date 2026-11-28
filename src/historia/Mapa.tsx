import { useEffect, useMemo, useState } from 'react'
import { geoConicConformalSpain } from 'd3-composite-projections'
import { geoPath } from 'd3-geo'
import { feature, mesh } from 'topojson-client'
import { topology } from 'topojson-server'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { PROVINCIAS } from '../geo/provincias'
import { useWidth } from '../graficos/util'
import type { PeriodoId } from './periodos'

export type Yac = { id: string; n: string; lat: number; lon: number; p: PeriodoId[]; t: string[]; c: string[]; pm?: boolean; bic?: boolean; w?: string; d?: boolean }

let vecinos: Promise<Feature<Geometry>[]> | null = null
/** Portugal (world-atlas, 1:110M), para que la península se vea entera: en la prehistoria no había fronteras. Francia y África quedan fuera del encuadre. */
const cargaVecinos = () => vecinos ??= fetch('../mundo.json').then(r => r.json()).then(t => (feature(t, t.objects.countries) as unknown as FeatureCollection<Geometry, { a2: string }>).features.filter(f => ['PT'].includes(f.properties.a2))).catch(() => [])

/**
 * La península sin fronteras de hoy: las provincias se pintan como una sola mancha de tierra. Los yacimientos del
 * periodo elegido se encienden; los clave llevan un anillo y su nombre al elegirlos.
 */
export function Mapa({ yac, periodo, sel, onSel, color }: { yac: Yac[]; periodo: PeriodoId; sel: string | null; onSel: (id: string | null) => void; color: string }) {
  const [wrap, W] = useWidth<HTMLDivElement>()
  const H = Math.round(W * 0.8)
  const [vec, setVec] = useState<Feature<Geometry>[]>([])
  useEffect(() => { cargaVecinos().then(setVec) }, [])
  const proj = useMemo(() => geoConicConformalSpain().fitExtent([[8, 8], [W - 8, H - 8]], PROVINCIAS), [W, H])
  const path = useMemo(() => geoPath(proj), [proj])
  const tierra = useMemo(() => PROVINCIAS.features.map(f => path(f as never) ?? '').join(' '), [path])
  // Solo la costa: el borde exterior de la unión de provincias (sin las líneas entre ellas)
  const costa = useMemo(() => { const t = topology({ p: PROVINCIAS as never }); return mesh(t as never, t.objects.p as never, (a, b) => a === b) }, [])
  const costaD = useMemo(() => path(costa as never) ?? '', [path, costa])
  const pts = useMemo(() => yac.filter(y => y.p.includes(periodo)).map(y => ({ y, xy: proj([y.lon, y.lat]) })).filter((x): x is { y: Yac; xy: [number, number] } => !!x.xy)
    .sort((a, b) => Number(!!a.y.d) - Number(!!b.y.d)), [yac, periodo, proj])
  const s = pts.find(p => p.y.id === sel)
  const borde = W ? proj.getCompositionBorders() : ''
  return (
    <div className="hmapa" ref={wrap} style={{ height: H || undefined }}>
      {W > 0 && <svg width={W} height={H} role="img" aria-label={`Yacimientos del periodo elegido: ${pts.length}`} onClick={e => { if (e.target === e.currentTarget) onSel(null) }}>
        <defs>
          <radialGradient id="hm-luz"><stop offset="0" stopColor={color} stopOpacity=".55" /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>
        </defs>
        <g className="hm-vecinos">{vec.map((f, i) => <path key={i} d={path(f as never) ?? ''} />)}</g>
        <path className="hm-tierra" d={tierra} />
        <path className="hm-costa" d={costaD} style={{ stroke: color }} />
        <path className="hm-recuadro" d={borde} />
        <g key={periodo} className="hm-puntos">
          {pts.map(({ y, xy: [x, yy] }, i) => y.d
            ? <g key={y.id} className={`hm-clave ${sel === y.id ? 'is-sel' : ''}`} transform={`translate(${x},${yy})`} onClick={() => onSel(sel === y.id ? null : y.id)} style={{ animationDelay: `${0.25 + (i % 30) * 0.012}s` }}>
                <circle r={14} fill="url(#hm-luz)" className="hm-halo" />
                <circle r={5.5} fill="none" stroke={color} strokeWidth={1.4} />
                <circle r={2.2} fill={color} />
                <circle r={16} fill="transparent" />
                <title>{y.n}</title>
              </g>
            : <circle key={y.id} cx={x} cy={yy} r={W < 500 ? 1.5 : 1.9} fill={color} className={`hm-punto ${sel === y.id ? 'is-sel' : ''}`} style={{ animationDelay: `${(i % 40) * 0.01}s` }} onClick={() => onSel(sel === y.id ? null : y.id)}><title>{y.n}</title></circle>)}
        </g>
        {s && <g className="hm-etiqueta" transform={`translate(${s.xy[0]},${s.xy[1]})`} pointerEvents="none">
          <text x={s.xy[0] > W * 0.62 ? -12 : 12} y={4} textAnchor={s.xy[0] > W * 0.62 ? 'end' : 'start'}>{s.y.n}</text>
        </g>}
      </svg>}
    </div>
  )
}
