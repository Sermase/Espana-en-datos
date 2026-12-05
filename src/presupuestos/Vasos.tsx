import { motion } from 'motion/react'
import { nf } from '../graficos'
import { reduced } from '../graficos/util'

/** Los vasos: cada uno se llena hasta el porcentaje de lo presupuestado que se gastó de verdad. */
export function Vasos({ vasos }: { vasos: { n: string; v: number }[] }) {
  const sin = reduced()
  return (
    <div className="vasos" role="list">
      {vasos.map((x, i) => {
        const v = Math.max(0, Math.min(100, x.v)), H = 150, y = 10 + (1 - v / 100) * H
        return <div key={x.n} className="vaso" role="listitem" aria-label={`${x.n}: ${nf(Math.round(x.v))} % gastado`}>
          <svg viewBox="0 0 120 180" width="120" height="180">
            <defs><clipPath id={`vaso${i}`}><path d="M14 10 L106 10 L96 160 L24 160 Z" /></clipPath></defs>
            <g clipPath={`url(#vaso${i})`}>
              <motion.rect x="0" width="120" height="170" fill={i ? '#ffd166' : 'var(--acc)'} fillOpacity={0.85} initial={sin ? false : { y: 170 }} animate={{ y }} transition={{ duration: 1.2, delay: i * 0.25, ease: 'easeOut' }} />
            </g>
            <path d="M14 10 L106 10 L96 160 L24 160 Z" fill="none" stroke="#c7dde4" strokeOpacity={0.6} strokeWidth={2} />
            <line x1="14" x2="106" y1="10" y2="10" stroke="#c7dde4" strokeDasharray="3 3" strokeOpacity={0.5} />
          </svg>
          <b>{nf(Math.round(x.v))} %</b><span>{x.n}</span>
        </div>
      })}
      <p className="nota">La raya de arriba es lo presupuestado (créditos definitivos); el agua, lo gastado (obligaciones reconocidas).</p>
    </div>
  )
}
