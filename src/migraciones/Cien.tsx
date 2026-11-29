import { useReducedMotion } from 'motion/react'
import { nf, useInView } from '../graficos'

/**
 * España en 100 personas: cada figura es un 1 % de la población. Se encienden, una a una, las nacidas fuera.
 * Una figura a medias se pinta a medias (el resto del porcentaje).
 */
export function Cien({ pct, color, etiqueta, resto }: { pct: number; color: string; etiqueta: string; resto: string }) {
  const [ref, visto] = useInView<HTMLDivElement>()
  const reduce = useReducedMotion()
  const enteras = Math.floor(pct), parte = pct - enteras
  return (
    <div className="cien" ref={ref}>
      <div className="cien-grid" role="img" aria-label={`${nf(pct, 1)} de cada 100 personas: ${etiqueta}`}>
        {Array.from({ length: 100 }, (_, i) => {
          const on = i < enteras, medio = i === enteras && parte > 0.05
          return <svg key={i} viewBox="0 0 20 32" className={`persona ${visto ? 'is-visto' : ''}`} style={{ animationDelay: reduce ? '0s' : `${(on ? i : 100) * 0.018}s` }}>
            <defs>{medio && <linearGradient id={`cp-${i}`} x1="0" x2="1"><stop offset={parte} stopColor={color} /><stop offset={parte} stopColor="#2a3b44" /></linearGradient>}</defs>
            <g fill={on ? color : medio ? `url(#cp-${i})` : '#2a3b44'}><circle cx="10" cy="6" r="5" /><path d="M3 31 V18 C3 13 6 11 10 11 C14 11 17 13 17 18 V31 Z" /></g>
          </svg>
        })}
      </div>
      <div className="cien-ley"><span><i style={{ background: color }} />{etiqueta}: <b>{nf(pct, 1)}</b> de cada 100</span><span><i style={{ background: '#2a3b44' }} />{resto}</span></div>
    </div>
  )
}
