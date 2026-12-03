import { useMemo, useState } from 'react'
import { nf, niceTicks, useInView } from '../graficos'
import { useWidth } from '../graficos/util'

/**
 * El latido de las empresas: cada mes, una barra hacia arriba con las sociedades creadas y otra hacia abajo
 * con las disueltas. Las barras crecen de izquierda a derecha al aparecer; pasar el dedo enseña cada mes.
 */
export function Latido({ meses, arriba, abajo, cA, cB }: { meses: string[]; arriba: (number | null)[]; abajo: (number | null)[]; cA: string; cB: string }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [vref, visto] = useInView<HTMLDivElement>()
  const [h, setH] = useState<number | null>(null)
  const w = Math.max(300, W || 700), H = 300, L = 44, R = 8, T = 10, B = 24
  const n = meses.length
  const maxA = Math.max(...arriba.map(v => v ?? 0)), maxB = Math.max(...abajo.map(v => v ?? 0))
  const tA = niceTicks(0, maxA, 3), tB = niceTicks(0, maxB, 2)
  const top = tA.at(-1)!, bot = tB.at(-1)!
  const y0 = T + (H - T - B) * (top / (top + bot))
  const ky = (H - T - B) / (top + bot)
  const bw = (w - L - R) / n
  const años = useMemo(() => meses.map((m, i) => [m, i] as const).filter(([m]) => m.endsWith('-01') && +m.slice(0, 4) % (n > 200 ? 5 : n > 60 ? 2 : 1) === 0), [meses, n])
  const fmtMes = (m: string) => new Date(m + '-15').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
  const mover = (x: number) => { const i = Math.floor((x - L) / bw); setH(i >= 0 && i < n ? i : null) }
  return (
    <div className="latido" ref={ref}>
      <div ref={vref} style={{ position: 'relative' }}>
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`Sociedades creadas y disueltas cada mes, de ${meses[0]} a ${meses[n - 1]}`}
          onPointerMove={e => mover(e.nativeEvent.offsetX)} onPointerDown={e => mover(e.nativeEvent.offsetX)} onPointerLeave={e => e.pointerType !== 'touch' && setH(null)}>
          {tA.map(t => <g key={'a' + t}><line x1={L} x2={w - R} y1={y0 - t * ky} y2={y0 - t * ky} className="lt-grid" /><text x={L - 6} y={y0 - t * ky + 4} className="lt-y">{nf(t)}</text></g>)}
          {tB.filter(t => t > 0).map(t => <g key={'b' + t}><line x1={L} x2={w - R} y1={y0 + t * ky} y2={y0 + t * ky} className="lt-grid" /><text x={L - 6} y={y0 + t * ky + 4} className="lt-y">{nf(t)}</text></g>)}
          <g className={visto ? 'lt-in' : 'lt-pre'}>
            {arriba.map((v, i) => v != null && <rect key={'u' + i} x={L + i * bw} width={Math.max(1, bw - (bw > 3 ? 1 : 0))} y={y0 - v * ky} height={v * ky} fill={cA} opacity={h == null || h === i ? 1 : 0.55} style={{ animationDelay: `${i / n * 1.2}s` }} />)}
            {abajo.map((v, i) => v != null && <rect key={'d' + i} x={L + i * bw} width={Math.max(1, bw - (bw > 3 ? 1 : 0))} y={y0} height={v * ky} fill={cB} opacity={h == null || h === i ? 1 : 0.55} style={{ animationDelay: `${i / n * 1.2}s` }} className="lt-abajo" />)}
          </g>
          <line x1={L} x2={w - R} y1={y0} y2={y0} className="lt-cero" />
          {años.map(([m, i]) => <text key={m} x={L + i * bw} y={H - 6} className="lt-x">{m.slice(0, 4)}</text>)}
          {h != null && <line x1={L + (h + .5) * bw} x2={L + (h + .5) * bw} y1={T} y2={H - B} className="lt-cursor" />}
        </svg>
        {h != null && <div className="lt-tip" style={{ left: Math.min(Math.max(L + h * bw, 90), w - 90) }}>
          <b>{fmtMes(meses[h])}</b>
          <span><i style={{ background: cA }} />{nf(arriba[h] ?? 0)} creadas</span>
          <span><i style={{ background: cB }} />{nf(abajo[h] ?? 0)} disueltas</span>
        </div>}
      </div>
    </div>
  )
}
