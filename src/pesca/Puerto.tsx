import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { nf } from '../graficos'
import { reduced } from '../graficos/util'

/**
 * El puerto: un barco por cada 100 pesqueros con base en España. Al reproducir los años, los barcos que dejan de
 * existir salen navegando hacia la derecha y se desvanecen.
 */
export function Puerto({ años, v }: { años: string[]; v: (number | null)[] }) {
  const idx = años.map((_, i) => i).filter(i => v[i] != null)
  const [k, setK] = useState(idx.length - 1), [play, setPlay] = useState(false)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setK(x => { if (x >= idx.length - 1) { setPlay(false); return x } return x + 1 }), 550)
    return () => clearInterval(t)
  }, [play, idx.length])
  if (!idx.length) return null
  const i = idx[k], max = Math.max(...idx.map(j => v[j]!)), n = Math.round(max / 100), on = Math.round(v[i]! / 100), sin = reduced()
  const cols = 25
  return (
    <div className="puerto">
      <div className="reproducir">
        <button onClick={() => { if (k >= idx.length - 1) setK(0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={0} max={idx.length - 1} value={k} onChange={e => { setPlay(false); setK(+e.target.value) }} aria-label="Año" />
        <output>{años[i]}</output>
      </div>
      <p className="pu-cifra" aria-live="polite"><b>{nf(v[i]!)}</b> barcos de pesca en {años[i]}{max > v[i]! ? <> · {nf(max - v[i]!)} menos que en el año con más</> : null}</p>
      <svg viewBox={`0 0 ${cols * 22 + 10} ${Math.ceil(n / cols) * 20 + 14}`} className="pu-mar" role="img" aria-label={`${nf(v[i]!)} barcos de pesca en ${años[i]}`}>
        <rect x="0" y="0" width="100%" height="100%" fill="url(#olas)" opacity=".5" />
        <defs><pattern id="olas" width="22" height="20" patternUnits="userSpaceOnUse"><path d="M0 17 q5.5 -3 11 0 t11 0" fill="none" stroke="#2c5566" strokeWidth="1" /></pattern></defs>
        {Array.from({ length: n }, (_, j) => {
          const x = 6 + (j % cols) * 22, y = 4 + Math.floor(j / cols) * 20, vivo = j < on
          return <g key={j} style={{ transform: `translateX(${vivo || sin ? 0 : 30}px)`, opacity: vivo ? 1 : 0.08, transition: sin ? 'none' : 'transform .6s ease, opacity .6s ease' }}>
            <path d={`M${x} ${y + 9} h16 l-3 5 h-10 z`} fill="var(--acc)" />
            <path d={`M${x + 7} ${y + 1} v8 M${x + 7} ${y + 2} l5 5 h-5`} stroke="var(--acc)" strokeWidth="1.2" fill="none" />
          </g>
        })}
      </svg>
      <p className="nota">Cada barco, 100 pesqueros de la flota registrada.</p>
    </div>
  )
}
