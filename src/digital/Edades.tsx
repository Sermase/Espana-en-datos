import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { nf } from '../graficos'

/**
 * Cien personas de cada edad: una rejilla de 10×10 por grupo de edad, con tantas casillas encendidas
 * como por ciento de ese grupo hace la cosa (usar internet, comprar…). El deslizador recorre los años y
 * las casillas se encienden o apagan con una transición. Tocar un grupo lo destaca.
 */
export function Edades({ años, edad, acc, verbo }: { años: string[]; edad: Record<string, (number | null)[]>; acc: string; verbo: string }) {
  const n = años.length
  const [i, setI] = useState(n - 1), [play, setPlay] = useState(false), [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setI(x => { if (x >= n - 1) { setPlay(false); return n - 1 } return x + 1 }), 650)
    return () => clearInterval(t)
  }, [play, n])
  const grupos = Object.entries(edad)
  const val = (s: (number | null)[]) => { for (let k = i; k >= 0; k--) if (s[k] != null) return s[k]!; return null }
  const vs = grupos.map(([g, s]) => [g, val(s)] as const).filter((x): x is readonly [string, number] => x[1] != null)
  const hi = vs.reduce((a, b) => (b[1] > a[1] ? b : a), vs[0]), lo = vs.reduce((a, b) => (b[1] < a[1] ? b : a), vs[0])
  const s = sel ? vs.find(x => x[0] === sel) : null
  return (
    <div className="edades">
      <div className="reproducir">
        <button onClick={() => { if (i >= n - 1) setI(0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={0} max={n - 1} value={i} onChange={e => { setPlay(false); setI(+e.target.value) }} aria-label="Año" />
        <output>{años[i]}</output>
      </div>
      <p className="lead" aria-live="polite">{s ? <>De cada 100 personas de {s[0]} años, <b>{nf(s[1], 0)}</b> {verbo} en {años[i]}.</> : hi && lo ? <>En {años[i]}, de cada 100 personas de {hi[0]} años, {nf(hi[1], 0)} {verbo}; de {lo[0]}, <b>{nf(lo[1], 0)}</b>. Toca un grupo.</> : null}</p>
      <div className="ed-filas">
        {grupos.map(([g, sr]) => { const v = val(sr); const on = Math.round(v ?? 0); return (
          <button key={g} className={`ed-g ${sel === g ? 'is-on' : ''} ${sel && sel !== g ? 'is-off' : ''}`} onClick={() => setSel(sel === g ? null : g)} aria-label={`${g} años: ${v == null ? 'sin dato' : nf(v, 0) + ' %'}`}>
            <span className="ed-rej">{Array.from({ length: 100 }, (_, k) => <i key={k} style={k < on ? { background: acc, transitionDelay: `${(k % 10) * 15}ms` } : undefined} />)}</span>
            <b>{v == null ? '—' : `${nf(v, 0)} %`}</b><span>{g}</span>
          </button>
        ) })}
      </div>
    </div>
  )
}

/**
 * Qué hacemos en internet según la edad: una tabla de calor (actividad × edad) en la que cada celda se
 * colorea según el porcentaje. Tocar una fila la abre con España frente a la UE.
 */
export function Calor({ filas, edades, acc }: { filas: { id: string; n: string; es: number | null; ue: number | null; edad: Record<string, number | null> }[]; edades: string[]; acc: string }) {
  const [sel, setSel] = useState<string | null>(null)
  const orden = [...filas].sort((a, b) => (b.es ?? 0) - (a.es ?? 0))
  return (
    <div className="calor" role="table" aria-label="Porcentaje de personas que hacen cada actividad en internet, por edad">
      <div className="ca-fila ca-cab" role="row"><span role="columnheader">Actividad</span>{edades.map(e => <span key={e} role="columnheader">{e}</span>)}<span role="columnheader">Total</span></div>
      {orden.map(f => (
        <div key={f.id} className={`ca-bloque ${sel === f.id ? 'is-on' : ''}`}>
          <button className="ca-fila" role="row" onClick={() => setSel(sel === f.id ? null : f.id)} aria-expanded={sel === f.id}>
            <span role="rowheader">{f.n}</span>
            {edades.map(e => { const v = f.edad[e]; return <span key={e} role="cell" className="ca-c" style={v != null ? { background: `color-mix(in oklab, ${acc} ${Math.round(v)}%, #0d1c24)`, color: v > 55 ? '#061018' : undefined } : undefined}>{v == null ? '·' : nf(v, 0)}</span> })}
            <span role="cell" className="ca-t">{f.es == null ? '—' : nf(f.es, 0)}</span>
          </button>
          {sel === f.id && <div className="ca-det">España <b>{nf(f.es ?? 0, 0)} %</b> · UE <b>{nf(f.ue ?? 0, 0)} %</b>. {f.es != null && f.ue != null ? (f.es > f.ue + 1 ? 'En España se hace más que en la media europea.' : f.es < f.ue - 1 ? 'En España se hace menos que en la media europea.' : 'Igual que la media europea.') : ''}</div>}
        </div>
      ))}
    </div>
  )
}
