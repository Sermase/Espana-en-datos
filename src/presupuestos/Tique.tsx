import { motion } from 'motion/react'
import { nf } from '../graficos'
import { reduced } from '../graficos/util'

export type Linea = { id: string; n: string; v: number; ref?: number }

/**
 * El tique del vecino: lo que el ayuntamiento presupuesta por habitante, línea a línea como un tique de compra que se
 * imprime de arriba abajo. Cada línea lleva una barrita y una marca con lo normal en los municipios de su tamaño.
 */
export function Tique({ titulo, sub, lineas, total, pie }: { titulo: string; sub: string; lineas: Linea[]; total: number; pie?: string }) {
  const max = Math.max(1, ...lineas.flatMap(l => [l.v, l.ref ?? 0]))
  const sin = reduced()
  return (
    <div className="tique" role="table" aria-label={`${titulo}: presupuesto por habitante`}>
      <div className="tq-cab"><b>{titulo}</b><span>{sub}</span></div>
      <div className="tq-raya" aria-hidden />
      {lineas.map((l, i) => <motion.div key={l.id + titulo} className="tq-l" role="row" initial={sin ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: sin ? 0 : i * 0.06, duration: 0.25 }}>
        <span className="tq-n" role="cell">{l.n}</span>
        <span className="tq-p" aria-hidden />
        <span className="tq-v" role="cell">{nf(l.v)} €</span>
        <span className="tq-b" aria-hidden>
          <i style={{ width: `${l.v / max * 100}%` }} />
          {l.ref != null && <em style={{ left: `${l.ref / max * 100}%` }} title={`Lo normal en su tamaño: ${nf(l.ref)} €`} />}
        </span>
      </motion.div>)}
      <div className="tq-raya" aria-hidden />
      <motion.div className="tq-tot" initial={sin ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sin ? 0 : lineas.length * 0.06 + 0.1 }}>
        <span>Total por vecino</span><b>{nf(total)} €</b>
      </motion.div>
      {pie && <p className="tq-pie">{pie}</p>}
    </div>
  )
}
