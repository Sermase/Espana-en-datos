import { nf } from '../graficos'
import { useInView } from '../graficos/util'

export type Tres = { sin: number | null; pen: number | null; con: number | null }
const PASOS = [
  { k: 'sin', n: 'Sin ninguna prestación', c: '#ff8f7a' },
  { k: 'pen', n: 'Con las pensiones', c: '#ffb4a2' },
  { k: 'con', n: 'Con todas las prestaciones', c: '#ffe0d6' },
] as const

/**
 * La escalera de la pobreza: tres columnas por país, de la pobreza que habría sin ninguna prestación a la que
 * queda con todas. Cada peldaño baja con una animación al entrar en pantalla y lleva escritos los puntos que quita.
 */
export function Escalera({ grupos, max = 50 }: { grupos: { id: string; n: string; t: Tres }[]; max?: number }) {
  const [ref, visto] = useInView<HTMLDivElement>()
  return (
    <div ref={ref} className={`escalera ${visto ? 'is-in' : ''}`}>
      {grupos.map(g => (
        <figure key={g.id} className="esc-g">
          <div className="esc-cols">
            {PASOS.map((p, i) => { const v = g.t[p.k], prev = i ? g.t[PASOS[i - 1].k] : null; return (
              <div key={p.k} className="esc-col" title={`${p.n}: ${v == null ? 'sin dato' : nf(v, 1) + ' %'}`}>
                <b>{v == null ? '—' : `${nf(v, 0)} %`}</b>
                <span className="esc-barra" style={{ height: `${((v ?? 0) / max) * 100}%`, background: p.c, transitionDelay: `${i * 0.35}s` }} />
                {prev != null && v != null && <small className="esc-quita">−{nf(prev - v, 0)}</small>}
              </div>
            ) })}
          </div>
          <figcaption>{g.n}</figcaption>
        </figure>
      ))}
      <div className="esc-ley">{PASOS.map(p => <span key={p.k}><i style={{ background: p.c }} />{p.n}</span>)}</div>
    </div>
  )
}
