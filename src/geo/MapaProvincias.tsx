import { useMemo, useState } from 'react'
import { geoConicConformalSpain } from 'd3-composite-projections'
import { geoPath } from 'd3-geo'
import { useInView, useWidth } from '../graficos/util'
import { topology } from 'topojson-server'
import { merge } from 'topojson-client'
import type { Feature, MultiPolygon } from 'geojson'
import { PROVINCIAS } from './provincias'

/** Une provincias en regiones (p. ej. comunidades) para pintar el dato al nivel al que existe, sin fronteras internas. */
const topo = topology({ p: PROVINCIAS as never })
const cacheGrupos = new Map<string, Feature<MultiPolygon, { id: string; n: string }>[]>()
export function unir(grupo: (cod: string) => string | null, clave: string) {
  if (cacheGrupos.has(clave)) return cacheGrupos.get(clave)!
  const geoms = (topo.objects.p as unknown as { geometries: { properties: { id: string } }[] }).geometries
  const ids = [...new Set(geoms.map(g => grupo(g.properties.id)).filter((x): x is string => !!x))]
  const out = ids.map(id => ({ type: 'Feature' as const, properties: { id, n: id }, geometry: merge(topo as never, geoms.filter(g => grupo(g.properties.id) === id) as never) as MultiPolygon }))
  cacheGrupos.set(clave, out); return out
}
/** Escala «cuanto más, peor»: de apagado (casi el fondo) a rojo oscuro pasando por oro y naranja. */
export const ESCALA_CALOR = ['#24434b', '#ffd166', '#f08c3a', '#d9412b', '#8f0f1e']
export const colorEscala = (stops: string[], f: number) => mezcla(stops, f)
function mezcla(stops: string[], f: number) {
  const x = Math.max(0, Math.min(1, f)) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), k = x - i
  const a = stops[i].match(/\w\w/g)!.map(h => parseInt(h, 16)), b = stops[i + 1].match(/\w\w/g)!.map(h => parseInt(h, 16))
  return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`
}
import './mapa-provincias.css'

/**
 * Mapa de provincias en SVG (sin teselas): cada provincia se pinta según su valor con una sola tinta (de tenue a intensa)
 * o, si `divergente`, con dos tintas alrededor de cero. Las provincias aparecen una tras otra de oeste a este
 * con una animación CSS (si no puede correr, el mapa se ve igual: la animación solo parte de transparente).
 */
export function MapaProvincias({ valor, fmt, titulo, color, divergente, sel, onSel, nota, grupo, claveGrupo = 'g', escala }: {
  valor: (cod: string) => number | null; fmt: (v: number) => string; titulo: string; color: string; divergente?: [string, string]
  sel?: string | null; onSel?: (cod: string | null) => void; nota?: string
  /** si el dato es de comunidad (u otra región), cada provincia → su región: se pintan las regiones enteras y `valor` recibe la región */
  grupo?: (cod: string) => string | null; claveGrupo?: string
  /** paradas de color para una escala secuencial propia (de menos a más) */
  escala?: string[]
}) {
  const [wrap, W] = useWidth<HTMLDivElement>()
  const [view, seen] = useInView<HTMLDivElement>()
  const [tip, setTip] = useState<{ x: number; y: number; cod: string } | null>(null)
  const H = Math.round(W * 0.74)
  const { path } = useMemo(() => ({ path: geoPath(geoConicConformalSpain().fitExtent([[6, 6], [W - 6, H - 6]], PROVINCIAS)) }), [W, H])
  const feats = useMemo(() => grupo ? unir(grupo, claveGrupo) : PROVINCIAS.features, [grupo, claveGrupo])
  const vals = feats.map(f => valor(f.properties.id)).filter((v): v is number => v != null)
  const lo = Math.min(...vals), hi = Math.max(...vals), amp = Math.max(Math.abs(lo), Math.abs(hi)) || 1
  // Si unas pocas se disparan (Madrid, casi siempre), una escala recta deja a las demás a oscuras: se curva hasta que la provincia del medio quede al 40 %
  const ord = [...vals].sort((a, b) => a - b), medio = ord.length ? (ord[ord.length >> 1] - lo) / (hi - lo || 1) : .5
  const curva = !divergente && medio > 0 && medio < .25 ? Math.log(.4) / Math.log(medio) : 1
  const t = (v: number) => Math.pow(Math.max(0, (v - lo) / (hi - lo || 1)), curva)
  const relleno = (v: number | null) => {
    if (v == null) return { fill: 'rgba(160,220,240,.05)' }
    if (divergente) return { fill: v >= 0 ? divergente[1] : divergente[0], fillOpacity: 0.15 + (Math.abs(v) / amp) * 0.8 }
    if (escala) return { fill: mezcla(escala, t(v)) }
    return { fill: color, fillOpacity: 0.2 + t(v) * 0.77 }
  }
  const orden = useMemo(() => new Map(feats.map(f => [f.properties.id, path.centroid(f as never)[0]] as const)), [path, feats])
  const nombre = (cod: string) => feats.find(f => f.properties.id === cod)?.properties.n ?? cod
  // Puesto de cada una (de más a menos) para el aviso: «3.ª de 52»
  const puesto = useMemo(() => { const o = feats.map(f => ({ id: f.properties.id, v: valor(f.properties.id) })).filter(x => x.v != null).sort((a, b) => b.v! - a.v!); return new Map(o.map((x, i) => [x.id, i + 1] as const)) }, [feats, valor])
  const enfoca = (e: { currentTarget: Element }, cod: string) => { const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as SVGSVGElement); const r = svg.getBoundingClientRect(), b = (e.currentTarget as SVGGraphicsElement).getBoundingClientRect(); setTip({ x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2, cod }) }
  const mueve = (e: React.PointerEvent<SVGElement>, cod: string) => { const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect(); setTip({ x: e.clientX - r.left, y: e.clientY - r.top, cod }) }
  const toca = (e: React.PointerEvent<SVGElement> | React.MouseEvent<SVGElement>, cod: string) => { if ('clientX' in e && e.clientX) { const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect(); setTip({ x: e.clientX - r.left, y: e.clientY - r.top, cod }) } onSel?.(sel === cod ? null : cod) }
  const tecla = (e: React.KeyboardEvent<SVGElement>, cod: string) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSel?.(sel === cod ? null : cod) } if (e.key === 'Escape') { setTip(null); onSel?.(null) } }
  const marca = tip?.cod ?? sel ?? null, vm = marca != null ? valor(marca) : null
  const fx = vm == null ? null : divergente ? (vm + amp) / (2 * amp) : t(vm)
  return (
    <figure className={`mp ${seen ? 'is-seen' : ''}`} ref={view}>
      <div className="mp-plot" ref={wrap} style={{ height: H }} onPointerLeave={e => e.pointerType !== 'touch' && setTip(null)}>
        {W > 0 && <svg width={W} height={H} role="group" aria-label={titulo} onClick={e => e.target === e.currentTarget && setTip(null)}>
          {feats.map(f => {
            const cod = f.properties.id, v = valor(cod)
            return <path key={cod} d={path(f as never) ?? ''} className={`mp-prov mp-area ${sel === cod ? 'is-sel' : ''} ${v != null ? 'has-v' : ''}`}
              style={{ ...relleno(v), animationDelay: `${(((orden.get(cod) ?? 0) / Math.max(1, W)) * 0.8).toFixed(2)}s` }}
              tabIndex={v != null ? 0 : -1} role="button" aria-label={`${f.properties.n}: ${v != null ? fmt(v) : 'sin dato'}`} aria-pressed={sel === cod}
              onFocus={e => enfoca(e, cod)} onBlur={() => setTip(null)} onKeyDown={e => tecla(e, cod)}
              onPointerMove={e => e.pointerType !== 'touch' && mueve(e, cod)}
              onClick={e => toca(e, cod)} />
          })}
          {/* Ceuta y Melilla son tan pequeñas que no se ven: se marcan con un círculo que también se puede tocar */}
          {feats.filter(f => /^(51|52)$/.test(f.properties.id) || ['Ceuta', 'Melilla'].includes(f.properties.id)).map(f => {
            const cod = f.properties.id, v = valor(cod), [cx, cy] = path.centroid(f as never)
            if (!isFinite(cx)) return null
            return <g key={'ciudad' + cod} className={`mp-ciudad ${sel === cod ? 'is-sel' : ''}`} onClick={e => toca(e, cod)}
              tabIndex={0} role="button" aria-label={`${f.properties.n}: ${v != null ? fmt(v) : 'sin dato'}`} onFocus={e => enfoca(e, cod)} onBlur={() => setTip(null)} onKeyDown={e => tecla(e, cod)}
              onPointerMove={e => e.pointerType !== 'touch' && mueve(e, cod)}>
              <circle cx={cx} cy={cy} r={Math.max(5, W / 110)} className="mp-prov has-v" style={relleno(v)} />
              <text x={cx + Math.max(8, W / 80)} y={cy + 4} className="mp-ciudad-n">{f.properties.n}</text>
            </g>
          })}
        </svg>}
        {tip && <div className="mp-tip" style={{ left: Math.max(0, Math.min(W - 170, tip.x + 12)), top: tip.y > H - 70 ? tip.y - 64 : tip.y + 12 }} role="status"><strong>{nombre(tip.cod)}</strong><span>{valor(tip.cod) != null ? fmt(valor(tip.cod)!) : 'Sin dato'}</span>{puesto.has(tip.cod) && puesto.size > 3 && <em>{puesto.get(tip.cod) === 1 ? 'La más alta' : puesto.get(tip.cod) === puesto.size ? 'La más baja' : `${puesto.get(tip.cod)}.ª de ${puesto.size}, de más a menos`}</em>}</div>}
      </div>
      {vals.length > 0 && <figcaption className="mp-ley">
        <span>{fmt(divergente ? -amp : lo)}</span>
        <span className="mp-pista"><i className="mp-barra" style={{ background: divergente ? `linear-gradient(90deg, ${divergente[0]}, rgba(160,220,240,.15), ${divergente[1]})` : escala ? `linear-gradient(90deg, ${escala.join(', ')})` : `linear-gradient(90deg, color-mix(in oklab, ${color} 22%, transparent), ${color})` }} />{fx != null && <b className="mp-tick" style={{ left: `${Math.max(0, Math.min(1, fx)) * 100}%` }} />}</span>
        <span>{fmt(divergente ? amp : hi)}</span>
        {fx != null && marca && <span className="mp-marca-ley" aria-hidden>{nombre(marca)}: <b>{fmt(vm!)}</b></span>}
        {(nota || curva !== 1) && <small>{curva !== 1 && 'El color separa mejor las cifras bajas, porque la más alta se dispara. '}{nota}</small>}
      </figcaption>}
    </figure>
  )
}
