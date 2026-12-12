import { useEffect, useMemo, useState } from 'react'
import { nf } from '../graficos'

/**
 * «El día que naciste»: la máxima, la mínima y la lluvia de un día cualquiera en el observatorio de una gran ciudad
 * (diario de GHCN-Daily, en décimas, que guarda scripts/clima.mjs), comparadas con el mismo día del calendario en todos los años.
 */
type Est = { id: string; n: string; desde: string; hasta: string }
type Diario = { id: string; n: string; desde: string; x: (number | null)[]; m: (number | null)[]; p: (number | null)[] }
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const d0 = (s: string) => Date.parse(s + 'T00:00Z')
const bonito = (n: string) => n.replace(/ \(aeropuerto\)/, '').replace(/\/.*$/, '').replace(/ - .*$/, '').replace('Sta. Cruz De Tenerife', 'Santa Cruz de Tenerife').replace('A Coruna', 'A Coruña').replace('Malaga', 'Málaga').replace('Cordoba', 'Córdoba').replace('Cadiz', 'Cádiz').replace('Leon', 'León').replace('San Sebastian', 'San Sebastián')
const grados = (v: number) => `${nf(v / 10, 1)} °C`

export function Dia({ estaciones }: { estaciones: Est[] }) {
  const lista = useMemo(() => [...estaciones].sort((a, b) => bonito(a.n).localeCompare(bonito(b.n), 'es')), [estaciones])
  const [id, setId] = useState(() => lista.find(e => /Retiro/.test(e.n))?.id ?? lista[0]?.id)
  const [fecha, setFecha] = useState('1990-06-15')
  const [d, setD] = useState<Diario | null>(null), [err, setErr] = useState(false)
  useEffect(() => { if (!id) return; setD(null); setErr(false); fetch(`./data/diario/${id}.json`).then(r => (r.ok ? r.json() : Promise.reject())).then(setD, () => setErr(true)) }, [id])
  const est = lista.find(e => e.id === id)
  const r = useMemo(() => {
    if (!d) return null
    const i = Math.round((d0(fecha) - d0(d.desde)) / 864e5)
    if (!(i >= 0 && i < d.x.length)) return { fuera: true as const }
    const md = fecha.slice(5)
    // el mismo día del calendario en todos los años con dato
    const mismos: { a: number; x: number | null; m: number | null; p: number | null }[] = []
    const a0 = +d.desde.slice(0, 4), a1 = a0 + Math.ceil(d.x.length / 365)
    for (let a = a0; a <= a1; a++) { const j = Math.round((d0(`${a}-${md}`) - d0(d.desde)) / 864e5); if (j >= 0 && j < d.x.length && !isNaN(j)) mismos.push({ a, x: d.x[j], m: d.m[j], p: d.p[j] }) }
    const xs = mismos.filter(o => o.x != null), x = d.x[i], m = d.m[i], p = d.p[i]
    const pct = x != null && xs.length >= 20 ? Math.round((xs.filter(o => o.x! < x).length / xs.length) * 100) : null
    const caliente = xs.reduce<typeof xs[0] | null>((b, o) => (!b || o.x! > b.x! ? o : b), null), fria = mismos.filter(o => o.m != null).reduce<typeof xs[0] | null>((b, o) => (!b || o.m! < b.m! ? o : b), null)
    const lluvias = mismos.filter(o => o.p != null), conLluvia = lluvias.filter(o => o.p! >= 1).length
    return { fuera: false as const, x, m, p, pct, n: xs.length, caliente, fria, lluvia: lluvias.length ? Math.round((conLluvia / lluvias.length) * 100) : null }
  }, [d, fecha])
  const [y, mo, da] = fecha.split('-').map(Number)
  const txtFecha = `${da} de ${MES[mo - 1]} de ${y}`
  return (
    <section className="gcard is-wide dia">
      <h2>El día que naciste</h2>
      <p className="lead">Elige una fecha y una ciudad y mira qué tiempo hizo, y cómo fue ese día frente al mismo día de todos los años con registro.</p>
      <div className="dia-mando">
        <label>Fecha<input type="date" value={fecha} min={est?.desde} max={est?.hasta} onChange={e => e.target.value && setFecha(e.target.value)} /></label>
        <label>Observatorio<select value={id} onChange={e => setId(e.target.value)}>{lista.map(e => <option key={e.id} value={e.id}>{bonito(e.n)} (desde {e.desde.slice(0, 4)})</option>)}</select></label>
      </div>
      {err && <p className="nota">No se ha podido cargar el diario de este observatorio.</p>}
      {!d && !err && <p className="nota">Cargando el diario…</p>}
      {r?.fuera && <p className="lead">El observatorio de {bonito(d!.n)} no tiene datos de ese día: su diario empieza el {d!.desde.split('-').reverse().join('/')}.</p>}
      {r && !r.fuera && <div className="dia-res" key={fecha + id}>
        <div className="dia-termo">
          <div><span>Máxima</span><b className="calor">{r.x != null ? grados(r.x) : '—'}</b></div>
          <div><span>Mínima</span><b className="frio">{r.m != null ? grados(r.m) : '—'}</b></div>
          <div><span>Lluvia</span><b className="agua">{r.p != null ? `${nf(r.p / 10, 1)} mm` : '—'}</b></div>
        </div>
        <p className="lead">
          El {txtFecha} en {bonito(d!.n)}{r.pct != null ? <>, la máxima fue más alta que la del <b>{r.pct} %</b> de los {nf(r.n)} {da} de {MES[mo - 1]} con registro: {r.pct >= 80 ? 'un día caluroso para la fecha' : r.pct <= 20 ? 'un día fresco para la fecha' : 'un día normal para la fecha'}.</> : '.'}
          {r.p != null && <> {r.p >= 10 ? 'Llovió con ganas.' : r.p >= 1 ? 'Llovió un poco.' : 'No llovió.'}</>}
        </p>
        <ul className="dia-mas">
          {r.caliente && <li>El {da} de {MES[mo - 1]} más caluroso: <b>{r.caliente.a}</b>, con {grados(r.caliente.x!)}.</li>}
          {r.fria?.m != null && <li>El más frío: <b>{r.fria.a}</b>, con una mínima de {grados(r.fria.m)}.</li>}
          {r.lluvia != null && <li>Llueve (1 mm o más) en el <b>{r.lluvia} %</b> de los {da} de {MES[mo - 1]}.</li>}
        </ul>
      </div>}
      <p className="nota">Datos diarios de los observatorios de AEMET recogidos por la NOAA (GHCN-Daily). Algunos observatorios se han movido o la ciudad ha crecido a su alrededor; los días con dato dudoso no se cuentan.</p>
    </section>
  )
}
