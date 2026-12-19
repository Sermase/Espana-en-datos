import { useEffect, useMemo, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { Mapa3D, type Punto3D } from '../geo/Mapa3D'
import { nf } from '../graficos'
import { popAt, provName, type Datos, type Muni } from './datos'

/**
 * España en rascacielos: los municipios más poblados como columnas de luz, tan altas como sus vecinos
 * en el año elegido. El color dice si han ganado o perdido gente desde el primer padrón de la serie.
 * Con el botón de reproducir, la ciudad crece año a año.
 */
const CUANTOS = [100, 300, 800] as const
const BANDAS = [
  { hasta: -10, c: '#ff5d6c', n: 'pierde más del 10 %' },
  { hasta: 0, c: '#ffb36b', n: 'pierde hasta el 10 %' },
  { hasta: 25, c: '#d9f3ff', n: 'gana hasta el 25 %' },
  { hasta: 60, c: '#56d8ff', n: 'gana del 25 al 60 %' },
  { hasta: Infinity, c: '#b57bff', n: 'gana más del 60 %' },
]
const colorDe = (v: number) => (BANDAS.find(b => v < b.hasta) ?? BANDAS[4]).c

export function Skyline({ d, onMuni }: { d: Datos; onMuni: (m: Muni) => void }) {
  const ys = d.years, y0 = ys[0]
  const [cuantos, setCuantos] = useState<(typeof CUANTOS)[number]>(300)
  const [año, setAño] = useState(ys[ys.length - 1]), [play, setPlay] = useState(false), [sel, setSel] = useState<string | null>(null)
  const quieto = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  // los mismos municipios todo el rato (los mayores hoy), para que al reproducir se vea crecer cada uno
  const lista = useMemo(() => d.munis.filter(m => Number.isFinite(m.cx)).sort((a, b) => (b.pop.at(-1) ?? 0) - (a.pop.at(-1) ?? 0)).slice(0, cuantos), [d, cuantos])
  const max = useMemo(() => Math.max(...lista.map(m => Math.max(...m.pop.map(v => v ?? 0)))), [lista])
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setAño(a => { const i = ys.indexOf(a); if (i >= ys.length - 1) { setPlay(false); return a } return ys[i + 1] }), quieto ? 900 : 420)
    return () => clearInterval(t)
  }, [play, ys, quieto])
  const cambio = (m: Muni) => { const a = popAt(d, m, y0), b = popAt(d, m, año); return a && b ? ((b - a) / a) * 100 : 0 }
  const puntos: Punto3D[] = lista.map(m => ({ id: m.id, n: m.n, lon: m.cx, lat: m.cy, h: Math.sqrt((popAt(d, m, año) ?? 0) / max), color: colorDe(cambio(m)) }))
  const byId = new Map(lista.map(m => [m.id, m]))
  const suma = lista.reduce((s, m) => s + (popAt(d, m, año) ?? 0), 0), total = d.munis.reduce((s, m) => s + (popAt(d, m, año) ?? 0), 0)
  const ganan = lista.filter(m => cambio(m) > 0).length
  return (
    <section className="skyline">
      <div className="sk-cab">
        <div>
          <h2>España en rascacielos</h2>
          <p>
            Los {nf(cuantos)} municipios con más vecinos hoy reunían en {año} a {nf(suma)} personas, el {nf((suma / total) * 100, 0)} % de toda España.
            {año > y0 && <> Desde {y0}, {nf(ganan)} han ganado población y {nf(cuantos - ganan)} la han perdido.</>}
            {' '}La altura es la población; el color, cuánto ha cambiado desde {y0}.
          </p>
        </div>
        <div className="sk-mandos">
          <div className="sk-seg" role="radiogroup" aria-label="Cuántos municipios">
            {CUANTOS.map(n => <button key={n} role="radio" aria-checked={cuantos === n} className={cuantos === n ? 'is-on' : ''} onClick={() => setCuantos(n)}>{n}</button>)}
          </div>
          <button className="sk-play" onClick={() => { if (!play && año === ys[ys.length - 1]) setAño(y0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : `Reproducir desde ${y0}`}>{play ? <Pause size={16} /> : <Play size={16} />}</button>
          <label className="sk-año"><b>{año}</b>
            <input type="range" min={0} max={ys.length - 1} value={ys.indexOf(año)} onChange={e => { setPlay(false); setAño(ys[+e.target.value]) }} aria-label="Año del padrón" />
          </label>
        </div>
      </div>
      <Mapa3D
        puntos={puntos} etiqueta={`Los ${cuantos} municipios más poblados de España en 3D, padrón de ${año}`} alto={innerWidth < 700 ? 470 : 600} acento="#56d8ff" altura={1.25}
        sel={sel} onSel={setSel}
        leyenda={BANDAS.map(b => <span key={b.c}><i style={{ background: b.c, color: b.c }} />{b.n}</span>)}
        ficha={p => {
          const m = byId.get(p.id)
          if (!m) return null
          const v = popAt(d, m, año) ?? 0, c = cambio(m), rank = [...lista].sort((a, b) => (popAt(d, b, año) ?? 0) - (popAt(d, a, año) ?? 0)).indexOf(m) + 1
          return (
            <>
              <b>{m.n}</b>
              <span className="m3d-sub">{provName(m.prov)}</span>
              <span className="m3d-dato" style={{ color: p.color }}>{nf(v)}</span>
              <span>vecinos en {año} · {año > y0 ? `${c >= 0 ? '+' : '−'}${nf(Math.abs(c), Math.abs(c) < 10 ? 1 : 0)} % desde ${y0}` : 'primer año de la serie'}</span>
              <span>El {nf(rank)}.º de estos {nf(cuantos)} en {año}.</span>
              <button className="sk-ir" onClick={() => onMuni(m)}>Ver su ficha en el mapa</button>
            </>
          )
        }}
      />
      <p className="nota">Padrón continuo del INE a 1 de enero. Cada columna sale del centro del término municipal: en municipios grandes (Madrid, Zaragoza) el casco puede quedar algo lejos.</p>
    </section>
  )
}
