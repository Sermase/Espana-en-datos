import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { nf } from '../graficos'

/**
 * Las velas: una vela por persona muerta en carretera el año elegido, sobre la cuadrícula del peor año.
 * Al reproducir, las velas de las vidas que ya no se pierden se apagan (quedan en gris).
 */
export function Velas({ años, v }: { años: string[]; v: (number | null)[] }) {
  const n = años.length
  const [i, setI] = useState(n - 1), [play, setPlay] = useState(false)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setI(x => { if (x >= n - 1) { setPlay(false); return n - 1 } return x + 1 }), 500)
    return () => clearInterval(t)
  }, [play, n])
  const max = Math.max(...v.filter((x): x is number => x != null)), cur = v[i] ?? 0, iMax = v.indexOf(max)
  // una vela cada 10 personas si son muchas, para que quepan
  const paso = max > 4000 ? 10 : max > 1500 ? 5 : 1, total = Math.ceil(max / paso), on = Math.round(cur / paso)
  return (
    <div className="velas">
      <div className="reproducir">
        <button onClick={() => { if (i >= n - 1) setI(0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={0} max={n - 1} value={i} onChange={e => { setPlay(false); setI(+e.target.value) }} aria-label="Año" />
        <output>{años[i]}</output>
      </div>
      <p className="ve-cifra" aria-live="polite"><b>{nf(cur)}</b> personas en {años[i]}{max > cur ? <> · {nf(max - cur)} menos que en {años[iMax]}</> : null}</p>
      <div className="ve-rejilla" role="img" aria-label={`${nf(cur)} muertos en carretera en ${años[i]}`}>
        {Array.from({ length: total }, (_, k) => <i key={k} className={k < on ? 'is-on' : ''} style={{ transitionDelay: `${(k % 40) * 6}ms` }} />)}
      </div>
      <p className="nota">Cada vela, {paso === 1 ? 'una persona' : `${paso} personas`}.</p>
    </div>
  )
}
