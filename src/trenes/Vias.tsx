import { useEffect, useMemo, useState } from 'react'
import { geoConicConformalSpain } from 'd3-composite-projections'
import { geoPath } from 'd3-geo'
import { Pause, Play } from 'lucide-react'
import { useWidth } from '../graficos/util'
import { PROVINCIAS } from '../geo/provincias'

export type Tren = { t: string; n: string; p: [number, number, number][] }
type Parada = [string, number, number]
const ahoraMadrid = () => { const s = new Date().toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour12: false }); const [h, m, x] = s.split(':').map(Number); return h * 3600 + m * 60 + x }
const hora = (s: number) => { const h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` }
export const COLOR_TIPO = (t: string) => /AVE|AVLO/i.test(t) ? '#ff5f7e' : /ALVIA|EUROMED|AVANT|INTERCITY|IRYO|OUIGO/i.test(t) ? '#ffd166' : '#7cc8ff'

/**
 * Las vías: cada tramo entre dos paradas seguidas de algún tren de hoy es una línea; cada tren, un punto que se mueve
 * entre paradas según su horario. Por defecto va a la hora real (se recalcula cada segundo); con el botón el día pasa
 * deprisa (un minuto por cada décima de segundo). Tocar un tren enseña su número, sus paradas y su horario.
 */
export function Vias({ paradas, trenes, sel, onSel }: { paradas: Parada[]; trenes: Tren[]; sel: number | null; onSel: (i: number | null) => void }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [t, setT] = useState(ahoraMadrid()), [rapido, setRapido] = useState(false)
  useEffect(() => {
    const id = setInterval(() => setT(x => rapido ? (x + 60) % 86400 : ahoraMadrid()), rapido ? 100 : 1000)
    return () => clearInterval(id)
  }, [rapido])
  const w = Math.max(300, W || 800), h = Math.round(w * 0.8)
  const { path, proj } = useMemo(() => { const proj = geoConicConformalSpain().fitExtent([[8, 8], [w - 8, h - 8]], PROVINCIAS as never); return { proj, path: geoPath(proj) } }, [w, h])
  // las paradas de Francia (trenes a Lyon o Marsella) se quedan fuera del mapa
  const xy = useMemo(() => paradas.map(p => (p[2] > 43.85 || p[1] > 4.4 ? null : proj([p[1], p[2]]) as [number, number] | null)), [paradas, proj])
  const provs = useMemo(() => PROVINCIAS.features.map(f => path(f as never) ?? '').join(''), [path])
  const tramos = useMemo(() => { const m = new Map<string, [number, number]>(); for (const tr of trenes) for (let i = 1; i < tr.p.length; i++) { const a = tr.p[i - 1][0], b = tr.p[i][0]; const k = a < b ? `${a}-${b}` : `${b}-${a}`; if (!m.has(k)) m.set(k, [a, b]) } return [...m.values()] }, [trenes])
  // dónde está cada tren a la hora t (se mira también t + 24 h para los que pasan de medianoche)
  const pos = trenes.map(tr => {
    for (const tt of [t, t + 86400]) {
      const p = tr.p
      if (tt < p[0][2] || tt > p[p.length - 1][1]) continue
      for (let i = 0; i < p.length; i++) {
        if (tt >= p[i][1] && tt <= p[i][2]) { const a = xy[p[i][0]]; return a ? { x: a[0], y: a[1], parado: true } : null }
        if (i + 1 < p.length && tt > p[i][2] && tt < p[i + 1][1]) { const a = xy[p[i][0]], b = xy[p[i + 1][0]]; if (!a || !b) return null; const f = (tt - p[i][2]) / (p[i + 1][1] - p[i][2]); return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, parado: false } }
      }
    }
    return null
  })
  const enMarcha = pos.filter(p => p && !p.parado).length
  const s = sel != null ? trenes[sel] : null
  return (
    <div ref={ref} className="vias">
      <div className="reproducir">
        <button onClick={() => { setRapido(r => !r); if (rapido) setT(ahoraMadrid()) }} aria-label={rapido ? 'Volver a la hora real' : 'Ver el día deprisa'}>{rapido ? <Pause size={18} /> : <Play size={18} />}</button>
        <span className="vi-estado">{rapido ? 'El día deprisa: un minuto cada décima de segundo' : 'Hora real'} · <b>{enMarcha}</b> trenes en marcha</span>
        <output>{hora(t)}</output>
      </div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Trenes de alta velocidad y larga distancia según su horario a las ${hora(t)}: ${enMarcha} en marcha`}>
        <path d={provs} className="vi-prov" />
        {tramos.map(([a, b], i) => { const A = xy[a], B = xy[b]; return A && B ? <line key={i} x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} className="vi-tramo" /> : null })}
        {s && s.p.slice(1).map((q, i) => { const A = xy[s.p[i][0]], B = xy[q[0]]; return A && B ? <line key={'s' + i} x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} className="vi-sel" /> : null })}
        {pos.map((p, i) => p && <circle key={i} cx={p.x} cy={p.y} r={sel === i ? 6 : 3.6} fill={COLOR_TIPO(trenes[i].t)} className={`vi-tren ${p.parado ? 'is-parado' : ''}`} onClick={() => onSel(sel === i ? null : i)}><title>{trenes[i].t} {trenes[i].n}</title></circle>)}
      </svg>
      {s && <div className="vi-ficha"><b>{s.t} {s.n}</b>: {s.p.map(q => `${paradas[q[0]][0]} ${hora(q[2])}`).join(' · ')}</div>}
    </div>
  )
}
