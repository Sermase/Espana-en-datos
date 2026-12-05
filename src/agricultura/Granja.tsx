import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { nf } from '../graficos'

export type Fila = { id: string; n: string; color: string; v: (number | null)[] }

/**
 * La granja: un punto por cada millón (de personas o de animales), en filas. Al cambiar de año los puntos
 * aparecen o se apagan. Sirve para ver de un vistazo que en España hay casi tantos cerdos como personas.
 */
export function Granja({ años, filas }: { años: string[]; filas: Fila[] }) {
  const n = años.length
  const [i, setI] = useState(n - 1), [play, setPlay] = useState(false)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setI(x => { if (x >= n - 1) { setPlay(false); return n - 1 } return x + 1 }), 600)
    return () => clearInterval(t)
  }, [play, n])
  const val = (s: (number | null)[]) => { for (let k = i; k >= Math.max(0, i - 2); k--) if (s[k] != null) return s[k]!; return null }
  const max = Math.max(...filas.flatMap(f => f.v.filter((x): x is number => x != null))) / 1000
  return (
    <div className="granja">
      <div className="reproducir">
        <button onClick={() => { if (i >= n - 1) setI(0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={0} max={n - 1} value={i} onChange={e => { setPlay(false); setI(+e.target.value) }} aria-label="Año" />
        <output>{años[i]}</output>
      </div>
      {filas.map(f => { const v = val(f.v), m = v == null ? 0 : v / 1000; return (
        <div key={f.id} className="gr-fila">
          <span className="gr-n">{f.n}<b>{v == null ? '—' : `${nf(m, 1)} M`}</b></span>
          <span className="gr-puntos" aria-label={`${f.n}: ${v == null ? 'sin dato' : nf(m, 1) + ' millones'}`}>
            {Array.from({ length: Math.ceil(max) }, (_, k) => <i key={k} style={{ background: f.color, opacity: k < Math.floor(m) ? 1 : k < m ? 0.45 : 0.06, transitionDelay: `${k * 8}ms` }} />)}
          </span>
        </div>
      ) })}
      <p className="nota">Un punto, un millón.</p>
    </div>
  )
}
