import { useState } from 'react'
import { nf } from '../graficos'
import { useInView, useWidth } from '../graficos/util'

export type Pico = { id: string; n: string; alt: number; sierra: string | null }

/**
 * La silueta: la cumbre más alta de cada sierra dibujada como un pico a escala, de la más alta a la más baja.
 * Los picos crecen desde el suelo al entrar en pantalla; tocar uno enseña su nombre, sierra y altitud.
 */
export function Silueta({ picos, acc }: { picos: Pico[]; acc: string }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [vref, visto] = useInView<HTMLDivElement>()
  const [sel, setSel] = useState<string | null>(picos[0]?.id ?? null)
  const w = Math.max(300, W || 800), H = Math.round(Math.min(300, w * 0.42)), base = H - 18, top = 26
  const max = Math.max(...picos.map(p => p.alt)), n = picos.length, paso = (w - 20) / n
  const suelo = 1500, y = (a: number) => base - ((a - suelo) / (max - suelo)) * (base - top)
  const s = picos.find(p => p.id === sel)
  return (
    <div ref={ref}>
      <div ref={vref} className={`silueta ${visto ? 'is-in' : ''}`}>
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`Cumbre más alta de cada sierra: ${picos.slice(0, 8).map(p => `${p.n} ${p.alt} m`).join(', ')}…`}>
          {[2000, 2500, 3000, 3500].filter(a => a < max).map(a => <g key={a}><line x1={0} x2={w} y1={y(a)} y2={y(a)} className="si-grid" /><text x={w - 2} y={y(a) - 3} className="si-t" textAnchor="end">{nf(a)} m</text></g>)}
          {picos.map((p, i) => { const cx = 10 + paso * (i + .5), half = Math.max(paso * 0.75, 10); return (
            <g key={p.id} className={`si-pico ${sel === p.id ? 'is-on' : ''}`} style={{ animationDelay: `${i * 30}ms` }} onClick={() => setSel(p.id)} onPointerEnter={() => setSel(p.id)}>
              <path d={`M${cx - half} ${base} L${cx - half * 0.18} ${y(p.alt) + 6} L${cx} ${y(p.alt)} L${cx + half * 0.25} ${y(p.alt) + 9} L${cx + half} ${base} Z`} fill={sel === p.id ? acc : 'rgba(214,236,255,.22)'} stroke="rgba(214,236,255,.5)" strokeWidth={0.7} />
              {p.alt > 2800 && <path d={`M${cx - half * 0.11} ${y(p.alt) + 4} L${cx} ${y(p.alt)} L${cx + half * 0.15} ${y(p.alt) + 5}`} stroke="#fff" strokeWidth={2} fill="none" />}
            </g>
          ) })}
          <line x1={0} x2={w} y1={base} y2={base} className="si-suelo" />
        </svg>
      </div>
      <p className="si-pie" aria-live="polite">{s ? <><b>{s.n}</b> · {nf(s.alt)} m{s.sierra ? ` · ${s.sierra}` : ''}</> : 'Toca un pico.'}</p>
    </div>
  )
}
