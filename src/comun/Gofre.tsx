import { useInView } from '../graficos/util'

export type Parte = { id: string; n: string; v: number; color: string }
/**
 * Cien casillas repartidas según el peso de cada parte (restos mayores, para que sumen 100).
 * Se encienden una a una al entrar en pantalla; tocar una casilla elige su parte y apaga las demás.
 */
export function Gofre({ partes, sel, onSel, titulo }: { partes: Parte[]; sel: string | null; onSel: (id: string | null) => void; titulo: string }) {
  const [ref, visto] = useInView<HTMLDivElement>()
  const T = partes.reduce((a, p) => a + Math.max(0, p.v), 0) || 1
  const exacto = partes.map(p => Math.max(0, p.v) / T * 100), base = exacto.map(Math.floor)
  exacto.map((x, i) => [x - base[i], i] as const).sort((a, b) => b[0] - a[0]).slice(0, 100 - base.reduce((a, b) => a + b, 0)).forEach(([, i]) => base[i]++)
  const celdas = partes.flatMap((p, i) => Array.from({ length: base[i] }, () => p))
  return (
    <div ref={ref} className={`gofre ${visto ? 'gofre-in' : 'gofre-pre'}`} role="img" aria-label={`${titulo}: ${partes.map((p, i) => `${p.n} ${base[i]} %`).join(', ')}`}>
      {celdas.map((p, i) => <span key={i} title={`${p.n}: ${Math.round(p.v / T * 1000) / 10} %`} className={sel && sel !== p.id ? 'is-off' : ''} style={{ background: p.color, animationDelay: `${i * 12}ms` }} onClick={() => onSel(sel === p.id ? null : p.id)} />)}
    </div>
  )
}
