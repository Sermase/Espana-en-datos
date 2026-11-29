import { useState } from 'react'
import { motion } from 'motion/react'
import { nf, useInView } from '../graficos'
import { useWidth } from '../graficos/util'
import { nombrePais } from '../mundo/MapaMundo'

export type PaisAsilo = { id: string; sol: number; res: number; pos: number; rfg: number; sprot: number; hum: number }
export const COL_ASILO = { rfg: '#3987e5', sprot: '#199e70', hum: '#c98500', neg: '#5a6b74' }

/**
 * Asilo por nacionalidad: la barra fina es cuántos lo pidieron; debajo, las resoluciones de ese año partidas en
 * estatuto de refugiado, protección subsidiaria, razones humanitarias y denegadas. A la derecha, qué parte salió bien.
 */
export function Embudo({ paises, color }: { paises: PaisAsilo[]; color: string }) {
  const [wrap, W] = useWidth<HTMLDivElement>()
  const [vref, visto] = useInView<HTMLDivElement>()
  const [sel, setSel] = useState<string | null>(null)
  const filas = paises.slice(0, 10)
  const max = Math.max(...filas.map(p => Math.max(p.sol, p.res)), 1)
  const lab = W < 560 ? 96 : 150, pctW = 52, bw = Math.max(40, W - lab - pctW - 8)
  const sx = (v: number) => (v / max) * bw
  return (
    <div className="embudo" ref={vref}>
      <div className="emb-ley">
        <span><i className="emb-sol" style={{ borderColor: color }} />Solicitudes</span>
        <span><i style={{ background: COL_ASILO.rfg }} />Refugio</span>
        <span><i style={{ background: COL_ASILO.sprot }} />Protección subsidiaria</span>
        <span><i style={{ background: COL_ASILO.hum }} />Razones humanitarias</span>
        <span><i style={{ background: COL_ASILO.neg }} />Denegadas</span>
      </div>
      <div ref={wrap}>
        {W > 0 && filas.map((p, k) => {
          const neg = Math.max(0, p.res - p.pos), tasa = p.res ? p.pos / p.res : 0
          const tramos = [['rfg', p.rfg], ['sprot', p.sprot], ['hum', p.hum], ['neg', neg]] as const
          let acc = 0
          return <button key={p.id} className={`emb-fila ${sel === p.id ? 'is-sel' : ''}`} onClick={() => setSel(sel === p.id ? null : p.id)} aria-expanded={sel === p.id}>
            <span className="emb-n" style={{ width: lab }}>{nombrePais(p.id)}</span>
            <svg width={bw} height={26} aria-hidden="true">
              <motion.rect y={2} height={5} rx={2} fill="none" stroke={color} strokeWidth={1.2} initial={{ width: 0 }} animate={{ width: visto ? sx(p.sol) : 0 }} transition={{ duration: .8, delay: k * .05 }} />
              {tramos.map(([c, v]) => { const x0 = acc; acc += v; return v > 0 && <motion.rect key={c} y={11} height={12} fill={COL_ASILO[c]} initial={{ width: 0, x: 0 }} animate={{ width: visto ? Math.max(0.5, sx(v) - 1) : 0, x: visto ? sx(x0) : 0 }} transition={{ duration: .8, delay: .3 + k * .05 }} /> })}
            </svg>
            <span className="emb-pct" style={{ width: pctW }}>{p.res ? `${nf(tasa * 100, 0)} %` : '—'}</span>
            {sel === p.id && <span className="emb-det">{nf(p.sol)} solicitudes · {nf(p.res)} resoluciones: {nf(p.rfg)} refugio, {nf(p.sprot)} protección subsidiaria, {nf(p.hum)} humanitarias y {nf(neg)} denegadas.</span>}
          </button>
        })}
      </div>
      <p className="nota">Las resoluciones de un año pueden ser de solicitudes de años anteriores: por eso a veces hay más resoluciones que solicitudes. El porcentaje es la parte de resoluciones favorables.</p>
    </div>
  )
}
