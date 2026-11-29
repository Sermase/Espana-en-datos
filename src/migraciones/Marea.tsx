import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { nf, niceTicks, useInView } from '../graficos'
import { useWidth } from '../graficos/util'

/**
 * La marea: cada año, quienes llegan suben por encima de la línea y quienes se van bajan por debajo.
 * La línea blanca es el saldo (llegan − se van). Al pasar por un año se ve su desglose.
 */
export function Marea({ años, llegan, seVan, color, salida }: { años: string[]; llegan: (number | null)[]; seVan: (number | null)[]; color: string; salida: string }) {
  const [wrap, W] = useWidth<HTMLDivElement>()
  const [vref, visto] = useInView<HTMLDivElement>()
  const reduce = useReducedMotion()
  const [i, setI] = useState<number | null>(null)
  const H = W < 560 ? 300 : 380, m = { t: 26, r: 14, b: 30, l: W < 560 ? 50 : 60 }
  const pts = años.map((a, k) => ({ a, up: llegan[k] ?? 0, dn: seVan[k] ?? 0 }))
  const max = Math.max(...pts.map(p => Math.max(p.up, p.dn)), 1)
  const ticks = niceTicks(0, max, 3)
  const top = ticks.at(-1)!
  const x = (k: number) => m.l + (k / Math.max(1, años.length - 1)) * (W - m.l - m.r)
  const mid = m.t + (H - m.t - m.b) / 2
  const y = (v: number) => mid - (v / top) * ((H - m.t - m.b) / 2)
  const g = useMemo(() => {
    if (!W) return null
    const linea = (f: (p: { up: number; dn: number }) => number) => pts.map((p, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(f(p)).toFixed(1)}`).join('')
    const zona = (f: (p: { up: number; dn: number }) => number) => `${linea(f)}L${x(pts.length - 1).toFixed(1)},${mid}L${x(0).toFixed(1)},${mid}Z`
    return { sube: zona(p => p.up), baja: zona(p => -p.dn), saldo: linea(p => p.up - p.dn) }
  }, [W, años.join(), llegan.join(), seVan.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const sel = i ?? años.length - 1, p = pts[sel]
  const negativos = pts.filter(p => p.up - p.dn < 0)
  const mover = (cx: number) => { const k = Math.round(((cx - m.l) / (W - m.l - m.r)) * (años.length - 1)); setI(Math.max(0, Math.min(años.length - 1, k))) }
  const cada = W < 560 ? 4 : 2
  const eti = (t: number) => (t >= 1e6 ? `${nf(t / 1e6, 1)} M` : `${nf(t / 1000)} mil`)
  return (
    <figure className="marea" ref={vref}>
      <div className="marea-cifras" aria-live="polite">
        <span className="mc-año">{p.a}</span>
        <span><i style={{ background: color }} />Llegan <b>{nf(p.up)}</b></span>
        <span><i style={{ background: salida }} />Se van <b>{nf(p.dn)}</b></span>
        <span className={p.up - p.dn < 0 ? 'neg' : 'pos'}>Saldo <b>{p.up - p.dn > 0 ? '+' : ''}{nf(p.up - p.dn)}</b></span>
      </div>
      <div ref={wrap} style={{ height: H }} onPointerMove={e => mover(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={e => e.pointerType !== 'touch' && setI(null)}>
        {g && <svg width={W} height={H} role="img" aria-label={`Inmigración y emigración de ${años[0]} a ${años.at(-1)}`}>
          <defs>
            <linearGradient id="mr-up" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".85" /><stop offset="1" stopColor={color} stopOpacity=".12" /></linearGradient>
            <linearGradient id="mr-dn" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={salida} stopOpacity=".12" /><stop offset="1" stopColor={salida} stopOpacity=".8" /></linearGradient>
            <clipPath id="mr-clip"><motion.rect x={0} y={0} height={H} initial={{ width: reduce ? W : 0 }} animate={{ width: visto ? W : (reduce ? W : 0) }} transition={{ duration: 1.8, ease: 'easeInOut' }} /></clipPath>
          </defs>
          {ticks.filter(t => t > 0).map(t => <g key={t} className="mr-grid">
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} /><line x1={m.l} x2={W - m.r} y1={y(-t)} y2={y(-t)} />
            <text x={m.l - 6} y={y(t) + 4}>{eti(t)}</text><text x={m.l - 6} y={y(-t) + 4}>{eti(t)}</text>
          </g>)}
          <g clipPath="url(#mr-clip)">
            <path d={g.sube} fill="url(#mr-up)" />
            <path d={g.baja} fill="url(#mr-dn)" />
            <path d={g.saldo} fill="none" stroke="#fff" strokeWidth={2} />
          </g>
          <line className="mr-eje" x1={m.l} x2={W - m.r} y1={mid} y2={mid} />
          <text className="mr-lab" x={m.l + 6} y={m.t + 2} style={{ fill: color }}>▲ llegan</text>
          <text className="mr-lab" x={m.l + 6} y={H - m.b - 6} style={{ fill: salida }}>▼ se van</text>
          {negativos.map(n => { const k = pts.indexOf(n); return <circle key={n.a} cx={x(k)} cy={y(n.up - n.dn)} r={3.5} className="mr-neg" /> })}
          <line className="mr-cursor" x1={x(sel)} x2={x(sel)} y1={m.t} y2={H - m.b} />
          <circle cx={x(sel)} cy={y(p.up - p.dn)} r={4.5} fill="#fff" />
          {años.map((a, k) => (k % cada === 0 || k === años.length - 1) && <text key={a} className="mr-x" x={x(k)} y={H - 8}>{a}</text>)}
        </svg>}
      </div>
      <figcaption className="nota">Línea blanca: el saldo (los que llegan menos los que se van). Incluye a españoles que vuelven o se marchan. Pasa el dedo o el ratón por la gráfica para ver cada año.</figcaption>
    </figure>
  )
}
