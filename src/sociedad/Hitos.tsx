import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { nf } from '../graficos'
import { useWidth } from '../graficos/util'

export type Hito = { id: string; n: string; color: string; es: (number | null)[]; ue: (number | null)[] }

/**
 * Los hitos de la vida: dos líneas de edad (España y la media de la UE) con una marca por hito (irse de casa,
 * casarse, el primer hijo). Al reproducir, las marcas se desplazan año a año hacia edades más altas.
 */
export function Hitos({ años, hitos }: { años: string[]; hitos: Hito[] }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const n = años.length
  const [i, setI] = useState(n - 1), [play, setPlay] = useState(false)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setI(x => { if (x >= n - 1) { setPlay(false); return n - 1 } return x + 1 }), 600)
    return () => clearInterval(t)
  }, [play, n])
  const val = (s: (number | null)[]) => { for (let k = i; k >= Math.max(0, i - 3); k--) if (s[k] != null) return s[k]!; return null }
  const w = Math.max(300, W || 800), L = 70, R = 16, a0 = 18, a1 = 36
  const x = (a: number) => L + (a - a0) / (a1 - a0) * (w - L - R)
  const filas = [{ id: 'es', n: 'España', y: 58 }, { id: 'ue', n: 'UE', y: 128 }] as const
  const H = 170
  return (
    <div className="hitos" ref={ref}>
      <div className="reproducir">
        <button onClick={() => { if (i >= n - 1) setI(0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={0} max={n - 1} value={i} onChange={e => { setPlay(false); setI(+e.target.value) }} aria-label="Año" />
        <output>{años[i]}</output>
      </div>
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`Edad media de los hitos de la vida en ${años[i]}: ${hitos.map(h => `${h.n}, España ${nf(val(h.es) ?? 0, 1)}`).join('; ')}`}>
        {Array.from({ length: (a1 - a0) / 2 + 1 }, (_, k) => a0 + k * 2).map(a => <g key={a}><line x1={x(a)} x2={x(a)} y1={22} y2={H - 18} className="hi-grid" /><text x={x(a)} y={H - 4} className="hi-t">{a}</text></g>)}
        {filas.map(f => <g key={f.id}>
          <text x={0} y={f.y + 5} className="hi-fila">{f.n}</text>
          <line x1={L} x2={w - R} y1={f.y} y2={f.y} className="hi-linea" />
          {(() => { const vs = hitos.map(h => val(h[f.id])); const orden = vs.map((v, k) => [v, k] as const).filter(([v]) => v != null).sort((a, b) => a[0]! - b[0]!); const abajo = new Set<number>(); orden.forEach(([v, k], j) => { if (j && x(v!) - x(orden[j - 1][0]!) < 34 && !abajo.has(orden[j - 1][1])) abajo.add(k) }); return hitos.map((h, k) => { const v = vs[k]; if (v == null) return null; return (
            <g key={h.id} className="hi-marca" style={{ transform: `translate(${x(Math.min(a1, Math.max(a0, v)))}px, ${f.y}px)` }}>
              <circle r={9} fill={h.color} />
              <text y={abajo.has(k) ? 26 : -15} className="hi-v">{nf(v, 1)}</text>
            </g>
          ) }) })()}
        </g>)}
      </svg>
      <div className="hi-ley">{hitos.map(h => <span key={h.id}><i style={{ background: h.color }} />{h.n}</span>)}<span className="hi-nota">años de edad</span></div>
    </div>
  )
}
