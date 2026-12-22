import { useEffect, useState, type ReactNode } from 'react'
import { Pause, Play } from 'lucide-react'
import { nf } from '../graficos'
import { useWidth } from '../graficos/util'

/**
 * El listón: cada país es una cuenta sobre una regla del 0 al máximo (% del PIB en I+D).
 * Al reproducir, las cuentas se deslizan año a año; España y la UE van marcadas y la meta del 3 % es una raya.
 * Tocar una cuenta la elige y deja su nombre fijo.
 */
export function Liston({ años, series, nombres, meta = null, metaTxt = '', acc, frase, dec = 2, paso = 1, titulo, unidad = ' %', desde = 0 }: {
  años: string[]; series: Record<string, (number | null)[]>; nombres: Record<string, string>; meta?: number | null; metaTxt?: string; acc: string
  /** texto de cabecera: España, su valor, su puesto y cuántos países hay */
  frase: (año: string, v: number | null, puesto: number, total: number) => ReactNode; dec?: number; paso?: number; titulo: string
  /** texto tras cada número de la regla (' %' por defecto) y dónde empieza la regla */
  unidad?: string; desde?: number
}) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const n = años.length
  // el último año con muchos países (el último suele venir a medias)
  const lleno = (i: number) => Object.values(series).filter(s => s[i] != null).length
  const fin = (() => { const m = Math.max(...años.map((_, i) => lleno(i))); for (let i = n - 1; i >= 0; i--) if (lleno(i) >= m * 0.8) return i; return n - 1 })()
  const [i, setI] = useState(fin), [play, setPlay] = useState(false), [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setI(x => { if (x >= fin) { setPlay(false); return fin } return x + 1 }), 700)
    return () => clearInterval(t)
  }, [play, fin])
  const w = Math.max(300, W || 800), L = 14, R = 14
  const max = Math.ceil(Math.max(meta != null ? meta * 1.15 : 0, ...Object.values(series).flatMap(s => s.filter((v): v is number => v != null))) / paso) * paso
  const x = (v: number) => L + (Math.max(desde, v) - desde) / (max - desde || 1) * (w - L - R)
  // valor de cada país este año (o el último que tenga, hasta dos años atrás)
  const val = (g: string) => { for (let k = i; k >= Math.max(0, i - 2); k--) { const v = series[g][k]; if (v != null) return v } return null }
  const puntos = Object.keys(series).map(g => ({ g, v: val(g) })).filter((p): p is { g: string; v: number } => p.v != null).sort((a, b) => a.v - b.v)
  // se apilan en filas para que no se pisen
  const filas: number[] = [], ocup: number[][] = []
  puntos.forEach((p, k) => { const px = x(p.v); let f = 0; while (f < 6 && (ocup[f] ?? []).some(q => Math.abs(q - px) < 13)) f++; (ocup[f] ??= []).push(px); filas[k] = f })
  const H = 150, base = 96 // las filas apiladas caben de sobra con ~30 países
  const pos = puntos.findIndex(p => p.g === 'ES'), es = puntos[pos]
  const rank = [...puntos].filter(p => p.g !== 'EU27_2020').sort((a, b) => b.v - a.v).findIndex(p => p.g === 'ES') + 1
  const total = puntos.filter(p => p.g !== 'EU27_2020').length
  const marca = sel ?? 'ES'
  const m = puntos.find(p => p.g === marca)
  return (
    <div className="liston" ref={ref}>
      {n > 1 && <div className="reproducir">
        <button onClick={() => { if (i >= fin) setI(0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={0} max={fin} value={i} onChange={e => { setPlay(false); setI(+e.target.value) }} aria-label="Año" />
        <output>{años[i]}</output>
      </div>}
      <p className="lead" aria-live="polite">{frase(años[i], es?.v ?? null, rank, total)} {m && marca !== 'ES' && <> {nombres[marca]}: {nf(m.v, dec)}{unidad}.</>}</p>
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`${titulo}, ${años[i]}`}>
        <line x1={L} x2={w - R} y1={base} y2={base} className="li-regla" />
        {Array.from({ length: Math.floor((max - desde) / paso) + 1 }, (_, t) => desde + t * paso).filter((_, t, a) => t % Math.max(1, Math.ceil(a.length * 38 / w)) === 0).map(t => <g key={t}><line x1={x(t)} x2={x(t)} y1={base} y2={base + 5} className="li-regla" /><text x={x(t)} y={base + 18} className="li-t">{t}{unidad}</text></g>)}
        {meta != null && <><line x1={x(meta)} x2={x(meta)} y1={8} y2={base} className="li-meta" />
        <text x={x(meta) + (x(meta) + metaTxt.length * 6.4 + 8 > w ? -5 : 5)} y={16} textAnchor={x(meta) + metaTxt.length * 6.4 + 8 > w ? 'end' : 'start'} className="li-meta-t">{metaTxt}</text></>}
        {puntos.map((p, k) => {
          const esp = p.g === 'ES', ue = p.g === 'EU27_2020', on = p.g === sel
          return <g key={p.g} className="li-cuenta" style={{ transform: `translate(${x(p.v)}px, ${base - 8 - filas[k] * 13}px)` }} onClick={() => setSel(on ? null : p.g)}>
            <circle r={esp || ue ? 7 : 5.5} fill={esp ? acc : ue ? '#fff' : 'rgba(200,225,235,.35)'} stroke={on ? '#fff' : 'none'} strokeWidth={2} />
            <title>{nombres[p.g]}: {nf(p.v, dec)}{unidad}</title>
          </g>
        })}
        {es && <text className="li-n li-es" style={{ transform: `translate(${x(es.v)}px, ${base + 36}px)` }}>España</text>}
        {m && marca !== 'ES' && <text className="li-n" style={{ transform: `translate(${x(m.v)}px, ${base + 52}px)` }}>{nombres[marca]}</text>}
      </svg>
      <div className="li-ley"><span><i style={{ background: acc }} />España</span><span><i style={{ background: '#fff' }} />Media de la UE</span><span><i style={{ background: 'rgba(200,225,235,.35)' }} />Otros países (toca uno)</span></div>
    </div>
  )
}
