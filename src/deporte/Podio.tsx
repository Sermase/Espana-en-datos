import { useState } from 'react'
import { useInView, useWidth } from '../graficos/util'

export type Juegos = { año: number; sede: string | null; deportistas: number | null; oro: number; plata: number; bronce: number }
const C = { oro: '#f4c542', plata: '#c9d3dc', bronce: '#cd7f4a' }

/**
 * El podio: una torre de monedas por Juegos (oro abajo, luego plata y bronce), que se apilan una a una al
 * entrar en pantalla. Tocar una torre enseña sus medallas y la sede.
 */
export function Podio({ juegos, alto = 260 }: { juegos: Juegos[]; alto?: number }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [vref, visto] = useInView<HTMLDivElement>()
  const max = Math.max(...juegos.map(j => j.oro + j.plata + j.bronce), 1)
  const [sel, setSel] = useState<number | null>(() => juegos.reduce<number | null>((a, j) => (a == null || j.oro + j.plata + j.bronce > (juegos.find(x => x.año === a)!.oro + juegos.find(x => x.año === a)!.plata + juegos.find(x => x.año === a)!.bronce) ? j.año : a), null))
  const w = Math.max(300, W || 800), n = juegos.length, paso = (w - 10) / n, r = Math.max(2, Math.min(paso * 0.38, (alto - 30) / max / 2))
  const s = juegos.find(j => j.año === sel)
  return (
    <div ref={ref}>
      <div ref={vref} className={`podio ${visto ? 'is-in' : ''}`}>
        <svg width={w} height={alto} viewBox={`0 0 ${w} ${alto}`} role="img" aria-label={`Medallas de España por Juegos: ${juegos.map(j => `${j.año}: ${j.oro + j.plata + j.bronce}`).join(', ')}`}>
          {juegos.map((j, i) => { const cx = 5 + paso * (i + .5), tot = j.oro + j.plata + j.bronce
            const monedas = [...Array(j.oro).fill('oro'), ...Array(j.plata).fill('plata'), ...Array(j.bronce).fill('bronce')] as ('oro' | 'plata' | 'bronce')[]
            return <g key={j.año} className={`po-torre ${sel === j.año ? 'is-on' : ''}`} onClick={() => setSel(j.año)} onPointerEnter={() => setSel(j.año)}>
              <rect x={cx - paso / 2} y={0} width={paso} height={alto} fill="transparent" />
              {monedas.map((m, k) => <circle key={k} cx={cx} cy={alto - 22 - r - k * r * 1.9} r={r} fill={C[m]} className="po-moneda" style={{ animationDelay: `${i * 40 + k * 25}ms` }} />)}
              {tot > 0 && <text x={cx} y={alto - 26 - tot * r * 1.9 - r} className="po-n">{tot}</text>}
              {(n < 20 || i % 2 === 0 || sel === j.año) && <text x={cx} y={alto - 6} className="po-a">{n > 16 ? `'${String(j.año).slice(2)}` : j.año}</text>}
            </g> })}
        </svg>
      </div>
      <p className="po-pie" aria-live="polite">{s ? <><b>{s.año}{s.sede ? ` · ${s.sede}` : ''}</b>: {s.oro} oros, {s.plata} platas y {s.bronce} bronces{s.deportistas ? `, con ${s.deportistas} deportistas` : ''}.</> : 'Toca una torre.'}</p>
    </div>
  )
}
