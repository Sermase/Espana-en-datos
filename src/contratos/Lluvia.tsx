import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { nf, useInView } from '../graficos'
import { reduced, useWidth } from '../graficos/util'

export const TIPOS: { id: string; n: string; c: string; cods: number[] }[] = [
  { id: 'serv', n: 'Servicios', c: '#9085e9', cods: [2, 22, 21] },
  { id: 'sum', n: 'Suministros', c: '#3987e5', cods: [1] },
  { id: 'obra', n: 'Obras', c: '#c98500', cods: [3, 31, 32] },
  { id: 'otro', n: 'Otros', c: '#5f7480', cods: [] },
]
const tipoDe = (c: number) => TIPOS.find(t => t.cods.includes(c)) ?? TIPOS[3]
const eur = (v: number) => v >= 1e6 ? `${nf(v / 1e6, v >= 1e7 ? 0 : 1)} M€` : v >= 1e3 ? `${nf(v / 1e3, 0)} mil €` : `${nf(v)} €`

/**
 * La lluvia de contratos: cada adjudicación cae en su columna según su importe (escala logarítmica, de mil euros a
 * cien millones) y se apila sobre las demás, coloreada por tipo. Tocar una columna dice cuántos hay en ese tramo.
 */
export function Lluvia({ puntos }: { puntos: [number, number, number | null, string][] }) {
  const [ref, w] = useWidth<HTMLDivElement>()
  const [vref, visto] = useInView<HTMLDivElement>()
  const [off, setOff] = useState<Set<string>>(new Set())
  const [sel, setSel] = useState<number | null>(null)
  const W = Math.max(300, w), D = W < 600 ? 4 : 6, cols = Math.floor((W - 20) / D), L0 = 3, L1 = 8
  const x2c = (v: number) => Math.max(0, Math.min(cols - 1, Math.floor((Math.log10(Math.max(v, 1000)) - L0) / (L1 - L0) * cols)))
  const { pilas, k, H } = useMemo(() => {
    const ps = puntos.filter(p => p[0] >= 1000 && !off.has(tipoDe(p[1]).id))
    const cnt: Record<string, number>[] = Array.from({ length: cols }, () => ({}))
    for (const p of ps) { const c = x2c(p[0]), t = tipoDe(p[1]).id; cnt[c][t] = (cnt[c][t] ?? 0) + 1 }
    const tot = cnt.map(o => Object.values(o).reduce((a, b) => a + b, 0)), mx = Math.max(1, ...tot)
    const filas = W < 600 ? 45 : 55
    const k = Math.max(1, Math.ceil(mx / filas))
    const pilas = cnt.map(o => TIPOS.flatMap(t => Array(Math.round((o[t.id] ?? 0) / k)).fill(t.c) as string[]))
    return { pilas, k, H: Math.min(filas, Math.ceil(mx / k)) * D + 4 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puntos, off, cols, W])
  const bajo = puntos.filter(p => p[0] < 1000).length
  const totCol = (c: number) => puntos.filter(p => p[0] >= 1000 && !off.has(tipoDe(p[1]).id) && x2c(p[0]) === c).length
  const marcas = [1e3, 1e4, 1e5, 1e6, 1e7, 1e8]
  const lo = sel != null ? 10 ** (L0 + sel / cols * (L1 - L0)) : 0, hi = sel != null ? 10 ** (L0 + (sel + 1) / cols * (L1 - L0)) : 0
  const sinAnim = reduced()
  return (
    <div className="lluvia" ref={ref}>
      <div className="chips" role="group" aria-label="Tipos de contrato">
        {TIPOS.map(t => <button key={t.id} className={off.has(t.id) ? '' : 'is-on'} aria-pressed={!off.has(t.id)} onClick={() => { const s = new Set(off); if (s.has(t.id)) s.delete(t.id); else s.add(t.id); setOff(s) }}><i style={{ background: t.c }} />{t.n}</button>)}
      </div>
      <div ref={vref}>
        <svg width={W} height={H + 34} role="img" aria-label="Adjudicaciones por importe, apiladas por tipo de contrato">
          {marcas.map(m => { const x = 10 + (Math.log10(m) - L0) / (L1 - L0) * cols * D; return <g key={m}><line x1={x} x2={x} y1={0} y2={H} className="ll-guia" /><text x={x} y={H + 16} textAnchor="middle" className="ll-eje">{eur(m)}</text></g> })}
          {pilas.map((p, c) => <g key={c} onClick={() => setSel(sel === c ? null : c)} style={{ cursor: 'pointer' }}>
            <rect x={10 + c * D} y={0} width={D} height={H} fill="transparent" />
            {visto && p.map((col, j) => <motion.circle key={j} cx={10 + c * D + D / 2} cy={H - j * D - D / 2} r={D / 2 - 0.6} fill={col} opacity={sel == null || sel === c ? 1 : 0.35}
              initial={sinAnim ? false : { cy: -10, opacity: 0 }} animate={{ cy: H - j * D - D / 2, opacity: sel == null || sel === c ? 1 : 0.35 }} transition={{ duration: 0.5, delay: sinAnim ? 0 : (c * 0.004 + j * 0.012) }} />)}
          </g>)}
          <text x={W - 10} y={H + 32} textAnchor="end" className="ll-eje">importe adjudicado sin IVA (escala logarítmica)</text>
        </svg>
      </div>
      <p className="nota" aria-live="polite">{sel != null ? <><b>{nf(totCol(sel))}</b> adjudicaciones entre {eur(lo)} y {eur(hi)}.</> : <>Cada punto, {k === 1 ? 'una adjudicación' : `${k} adjudicaciones`}. Toca una columna para ver cuántas hay en ese tramo.{bajo ? <> No salen {nf(bajo)} de menos de 1.000 €, que suelen ser precios unitarios.</> : null}</>}</p>
    </div>
  )
}
