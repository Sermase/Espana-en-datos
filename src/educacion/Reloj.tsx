import { nf } from '../graficos'

type Tres = { bajo: number | null; medio: number | null; alto: number | null }
const C = { alto: '#7cc8ff', medio: '#c3f584', bajo: '#f2b880' }
const N = { alto: 'Superiores', medio: 'Medios', bajo: 'Hasta la ESO' }

/**
 * El reloj de arena: tres franjas (estudios superiores arriba, medios en medio, hasta la ESO abajo), cada una
 * tan ancha como su porcentaje, unidas por rampas. En España sale un reloj de arena (poca gente en medio);
 * en la media europea, un rombo. Las franjas cambian de ancho con una transición al cambiar edad o año.
 */
export function Reloj({ es, ue, sel, onSel }: { es: Tres; ue: Tres; sel: string | null; onSel: (k: string | null) => void }) {
  const W = 300, H = 250, fila = 54, y0 = 20, gap = 26
  const figura = (t: Tres, nombre: string) => {
    const ks = ['alto', 'medio', 'bajo'] as const
    const ws = ks.map(k => Math.max(4, ((t[k] ?? 0) / 60) * (W - 40)))
    return (
      <figure className="reloj-f">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${nombre}: ${ks.map(k => `${N[k]} ${nf(t[k] ?? 0, 0)} %`).join(', ')}`}>
          {ks.slice(0, 2).map((k, i) => { const a = ws[i], b = ws[i + 1], ya = y0 + i * (fila + gap) + fila, yb = ya + gap
            return <polygon key={'r' + k} className="reloj-rampa" points={`${W / 2 - a / 2},${ya} ${W / 2 + a / 2},${ya} ${W / 2 + b / 2},${yb} ${W / 2 - b / 2},${yb}`} /> })}
          {ks.map((k, i) => { const w = ws[i], y = y0 + i * (fila + gap); return (
            <g key={k} className={`reloj-franja ${sel && sel !== k ? 'is-off' : ''}`} onClick={() => onSel(sel === k ? null : k)}>
              <rect x={W / 2 - w / 2} y={y} width={w} height={fila} rx={4} fill={C[k]} />
              <text x={W / 2} y={y + fila / 2 + 6} className="reloj-v">{t[k] == null ? '—' : `${nf(t[k]!, 0)} %`}</text>
            </g>
          ) })}
        </svg>
        <figcaption>{nombre}</figcaption>
      </figure>
    )
  }
  return (
    <div className="reloj">
      {figura(es, 'España')}
      {figura(ue, 'Media de la UE')}
      <div className="reloj-ley">{(['alto', 'medio', 'bajo'] as const).map(k => <button key={k} className={sel === k ? 'is-on' : ''} onClick={() => onSel(sel === k ? null : k)}><i style={{ background: C[k] }} />{N[k]}{k === 'medio' ? ' (bachillerato y FP media)' : k === 'alto' ? ' (FP superior y universidad)' : ''}</button>)}</div>
    </div>
  )
}
