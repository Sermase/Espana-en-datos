import { useState } from 'react'
import { nf } from '../graficos'

/**
 * «¿Cuántos años quedan?»: la tabla de vida de España (Eurostat demo_mlexpec y demo_mlifetable) a la edad elegida.
 * Es la media de toda la población de esa edad y sexo, no una predicción para nadie.
 */
type Sx = 'T' | 'M' | 'F'
export type Tabla = { año: string; M: number[]; F: number[]; T: number[]; vivos?: Record<Sx, number[]>; añoVivos?: string }
const SX: { id: Sx; n: string }[] = [{ id: 'F', n: 'Mujer' }, { id: 'M', n: 'Hombre' }, { id: 'T', n: 'Sin distinguir' }]

export function Calculadora({ t, color }: { t: Tabla; color: string }) {
  const [edad, setEdad] = useState(40), [sx, setSx] = useState<Sx>('F')
  const tope = t[sx].length - 1, e = Math.min(tope, edad), quedan = t[sx][e]
  if (quedan == null) return null
  const llega = edad + quedan
  const v = t.vivos?.[sx], base = v?.[edad]
  const hasta = (a: number) => (v && base && a > edad && v[a] != null ? Math.round((v[a] / base) * 100) : null)
  const metas = [80, 90, 100].filter(a => a > edad).map(a => ({ a, p: hasta(a) })).filter(x => x.p != null) as { a: number; p: number }[]
  const max = Math.max(100, Math.ceil(llega / 10) * 10)
  return (
    <section className="gcard is-wide calc">
      <h2>¿Cuántos años quedan, de media?</h2>
      <p className="lead">Elige una edad: la tabla de vida de España de {t.año} dice cuántos años más vive de media la gente de esa edad. Es una media de todos, no una predicción para nadie.</p>
      <div className="calc-mando">
        <div className="chips">{SX.map(s => <button key={s.id} className={s.id === sx ? 'is-on' : ''} aria-pressed={s.id === sx} onClick={() => setSx(s.id)}>{s.n}</button>)}</div>
        <label className="calc-edad">Edad: <b>{edad}</b> años<input type="range" min={0} max={t.T.length - 1} value={edad} onChange={ev => setEdad(+ev.target.value)} aria-label="Edad" /></label>
      </div>
      <div className="calc-vida" role="img" aria-label={`De ${edad} años a ${nf(llega, 1)} años de media`}>
        <div className="calc-pista">
          <i className="calc-vivido" style={{ width: `${(edad / max) * 100}%` }} />
          <i className="calc-queda" style={{ left: `${(edad / max) * 100}%`, width: `${(quedan / max) * 100}%`, background: color }} />
          <b className="calc-punto" style={{ left: `${(llega / max) * 100}%` }} />
        </div>
        <div className="calc-eje">{Array.from({ length: max / 10 + 1 }, (_, k) => <span key={k} style={{ left: `${k * 10 / max * 100}%` }}>{k * 10}</span>)}</div>
      </div>
      <p className="lead">
        A los {edad} años quedan de media <b>{nf(quedan, 1)} años</b>: se llega a los <b>{nf(llega, 1)}</b>.
        {edad > 0 && t[sx][0] != null && <> Al nacer, la media era {nf(t[sx][0], 1)}: cuantos más años se cumplen, más lejos queda la meta, porque ya se han superado los riesgos de antes.</>}
      </p>
      {metas.length > 0 && <ul className="calc-metas">{metas.map(m => <li key={m.a}><b>{m.p}</b> de cada 100 de {edad} años llegan a los {m.a}</li>)}</ul>}
      <p className="note">Tablas de mortalidad de Eurostat con datos del INE{t.añoVivos ? ` (supervivientes, ${t.añoVivos})` : ''}: suponen que las tasas de mortalidad de hoy no cambian, así que si la salud sigue mejorando, la realidad será algo mejor.</p>
    </section>
  )
}
