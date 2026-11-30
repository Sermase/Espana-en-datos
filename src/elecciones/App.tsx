import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Calculator, History, Landmark, Scale } from 'lucide-react'
import { Barras, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Curiosidades } from '../Curiosidades'
import { Hemiciclo } from './Hemiciclo'
import { Evolucion } from './Evolucion'
import { repartir, vivo, type Partido, type Sistema } from './reparto'

export type Eleccion = { clave: string; fecha: string; censo: number | null; votantes: number | null; validos: number; blancos: number | null; nulos: number | null; participacion: number | null; escrutado: number | null; soloResidentes: boolean; otros: number; partidos: Partido[] }
type Datos = { fecha: string; ultima: string; elecciones: Eleccion[] }
const SECCIONES = [
  { id: 'resultados', nombre: 'Resultados', icon: Landmark },
  { id: 'suma', nombre: '¿Quién suma 176?', icon: Calculator },
  { id: 'evolucion', nombre: 'Evolución desde 1977', icon: History },
  { id: 'sin-dhondt', nombre: "La ley D'Hondt", icon: Scale },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const SIS: { id: Sistema; nombre: string; corto: string }[] = [
  { id: 'real', nombre: "D'Hondt en cada provincia, como manda la ley", corto: 'Real' },
  { id: 'dhondt', nombre: 'La misma fórmula, con toda España como un solo distrito', corto: "D'Hondt en un distrito" },
  { id: 'proporcional', nombre: 'Cada partido, su parte exacta de los 350', corto: 'Proporcional puro' },
]
export const pct = (v: number, d = 1) => `${nf(v, d)} %`
const fechaLarga = (f: string) => new Date(f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
export const añoDe = (c: string) => c.replace('A', ' (abr.)').replace('N', ' (nov.)')

export function Card({ t, lead, children, wide, fuente }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean; fuente?: ReactNode }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}{fuente && <p className="fuente">{fuente}</p>}</section>
}

/** % de votos frente a % de escaños: un punto hueco (votos) y uno lleno (escaños) unidos por una línea. */
function VotosEscanos({ ps, esc, validos }: { ps: Partido[]; esc: number[]; validos: number }) {
  const filas = ps.map((p, i) => ({ p, v: p.votos / validos * 100, e: esc[i] / 350 * 100 })).filter(f => f.v >= 0.8 || f.e > 0)
  const max = Math.ceil(Math.max(...filas.map(f => Math.max(f.v, f.e))) / 5) * 5
  return (
    <div className="pesas" role="table" aria-label="Porcentaje de votos y de escaños por partido">
      <div className="pesas-ley"><span><i className="hueco" />% de los votos</span><span><i />% de los escaños</span></div>
      {filas.map(({ p, v, e }) => { const c = vivo(p.color), a = Math.min(v, e), b = Math.max(v, e); return (
        <div className="pesa" key={p.id} role="row">
          <span className="pesa-n" role="cell">{p.id}</span>
          <span className="pesa-t" role="cell">
            <span className="pesa-l" style={{ left: `${a / max * 100}%`, width: `${(b - a) / max * 100}%`, background: c }} />
            <span className="pesa-v" style={{ left: `${v / max * 100}%`, borderColor: c }} title={`${pct(v)} de los votos`} />
            <span className="pesa-e" style={{ left: `${e / max * 100}%`, background: c }} title={`${pct(e)} de los escaños`} />
          </span>
          <span className={`pesa-d ${e - v > 0.05 ? 'mas' : e - v < -0.05 ? 'menos' : ''}`} role="cell">{e - v >= 0 ? '+' : '−'}{nf(Math.abs(e - v), 1)}</span>
        </div>
      ) })}
      <p className="nota">A la derecha, puntos de diferencia entre su parte de escaños y su parte de votos.</p>
    </div>
  )
}

const fechaDe = (e: Eleccion) => fechaLarga(e.fecha)

/** Selector de elección: una pastilla por año, la más reciente a la derecha. */
function Selector({ es, k, setK }: { es: Eleccion[]; k: string; setK: (k: string) => void }) {
  return <div className="años" role="radiogroup" aria-label="Elección">
    {es.map(e => <button key={e.clave} role="radio" aria-checked={k === e.clave} className={k === e.clave ? 'is-on' : ''} onClick={() => setK(e.clave)}>{añoDe(e.clave)}</button>)}
  </div>
}

function Resultados({ e, ant, go }: { e: Eleccion; ant?: Eleccion; go: (s: Sec) => void }) {
  const ps = e.partidos, [sel, setSel] = useState<string | null>(null)
  const orden = [...ps].sort((a, b) => b.escanos - a.escanos)
  const primero = orden[0], segundo = orden[1]
  const conEsc = ps.filter(p => p.escanos > 0)
  const precio = conEsc.map(p => ({ p, v: p.votos / p.escanos })).sort((a, b) => b.v - a.v)
  const sinEsc = ps.filter(p => p.escanos === 0).sort((a, b) => b.votos - a.votos)[0]
  const cambios = ps.filter(p => p.dif != null && p.dif !== 0)
  const nuevos = ps.filter(p => p.dif == null && p.escanos > 0)
  const v = (p: Partido) => p.votos / e.validos * 100
  return <div className="graficos">
    <div className="kpis is-wide">
      <div className="kpi"><span className="kpi-l">Participación{e.soloResidentes ? ', residentes' : ''}</span><span className="kpi-v">{e.participacion != null ? pct(e.participacion, 2) : '—'}</span><span className="kpi-d">{e.votantes && e.censo ? `${nf(e.votantes)} votantes de ${nf(e.censo)}` : ''}</span></div>
      <div className="kpi"><span className="kpi-l">Más escaños</span><span className="kpi-v">{primero.id} · {primero.escanos}</span><span className="kpi-d">{primero.escanos >= 176 ? `mayoría absoluta, ${primero.escanos - 176} de margen` : `a ${176 - primero.escanos} de la mayoría absoluta`}</span></div>
      <div className="kpi"><span className="kpi-l">Segundo</span><span className="kpi-v">{segundo.id} · {segundo.escanos}</span><span className="kpi-d">{nf(primero.escanos - segundo.escanos)} escaños menos que {primero.id}</span></div>
      <div className="kpi"><span className="kpi-l">Partidos con escaño</span><span className="kpi-v">{conEsc.length}</span><span className="kpi-d">{e.escrutado && e.escrutado < 100 ? `escrutado el ${nf(e.escrutado, 2)} %` : 'resultado definitivo'}</span></div>
    </div>
    <Card t={`El Congreso que sale del ${fechaDe(e)}`} wide lead={<>{primero.id} gana <b>{primero.escanos}</b> escaños con el {pct(v(primero))} de los votos, y {segundo.id} <b>{segundo.escanos}</b> con el {pct(v(segundo))}. {primero.escanos < 176 ? <>Nadie llega a 176: <button className="enlace" onClick={() => go('suma')}>prueba quién suma</button>.</> : `${primero.id} tiene mayoría absoluta.`}</>}>
      <Hemiciclo titulo="Escaños en el Congreso" partidos={ps.map(p => ({ id: p.id, nombre: p.id, color: p.color }))} escanos={ps.map(p => p.escanos)} sel={sel} onSel={setSel} />
    </Card>
    <Card t="Votos y escaños no son lo mismo" lead={<>{(() => { const pr = ps.filter(p => p.escanos / 3.5 > v(p) + 0.5).map(p => p.id); return pr.length ? <>Con el sistema actual, {pr.join(' y ')} {pr.length > 1 ? 'tienen' : 'tiene'} más parte del Congreso que de los votos. </> : null })()}<button className="enlace" onClick={() => go('sin-dhondt')}>¿Y sin D'Hondt?</button></>}>
      <VotosEscanos ps={ps} esc={ps.map(p => p.escanos)} validos={e.validos} />
    </Card>
    <Card t="Lo que cuesta un escaño" lead={<>Votos por escaño ganado. A {precio[0].p.id} cada escaño le cuesta <b>{nf(precio[0].v)}</b> votos; a {precio[precio.length - 1].p.id}, {nf(precio[precio.length - 1].v)}.{sinEsc && <> {sinEsc.id} se queda sin escaño con {nf(sinEsc.votos)} votos.</>}</>}>
      <Barras titulo="Votos por escaño" fmt={x => nf(x)} limite={14} unidad="Votos por cada escaño ganado" items={precio.map(({ p, v }) => ({ id: p.id, nombre: p.id, valor: Math.round(v), color: vivo(p.color) }))} />
    </Card>
    {ant && cambios.length > 0 && <Card t={`Qué cambia desde ${añoDe(ant.clave)}`} lead={<>Escaños ganados o perdidos frente a las generales anteriores, por sigla{nuevos.length ? <>. Sin escaño propio en {añoDe(ant.clave)} (nuevas o con otro nombre): {nuevos.map(p => p.id).join(', ')}</> : ''}.</>}>
      <Barras titulo={`Cambio de escaños desde ${añoDe(ant.clave)}`} fmt={x => (x > 0 ? '+' : '') + nf(x)} limite={16} items={cambios.sort((a, b) => (b.dif ?? 0) - (a.dif ?? 0)).map(p => ({ id: p.id, nombre: p.id, valor: p.dif ?? 0, color: vivo(p.color) }))} />
    </Card>}
    <Card t="Todos los votos" lead={<>Votos de cada candidatura{e.blancos != null ? <>. Hubo además {nf(e.blancos)} votos en blanco{e.nulos != null ? <> y {nf(e.nulos)} nulos</> : ''}</> : ''}.</>}>
      <Barras titulo="Votos por candidatura" fmt={x => nf(x)} limite={10} suma items={[...ps].sort((a, b) => b.votos - a.votos).map(p => ({ id: p.id, nombre: p.id, sub: p.nombre !== p.id ? p.nombre : undefined, valor: p.votos, color: vivo(p.color) }))} />
    </Card>
  </div>
}

function Simulacion({ e }: { e: Eleccion }) {
  const ps = e.partidos
  const [sis, setSis] = useState<Sistema>('proporcional'), [barrera, setBarrera] = useState(false), [sel, setSel] = useState<string | null>(null)
  const real = ps.map(p => p.escanos), dh = repartir(ps, 'dhondt', barrera, e.validos), pr = repartir(ps, 'proporcional', barrera, e.validos)
  const esc = sis === 'real' ? real : sis === 'dhondt' ? dh : pr
  const dif = ps.map((p, i) => ({ p, d: esc[i] - real[i] })).filter(x => x.d !== 0).sort((a, b) => b.d - a.d)
  const gana = dif[0], pierde = dif[dif.length - 1]
  const mov = (a: number[], b: number[]) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / 2
  const porProv = mov(dh, real), porFormula = mov(pr, dh)
  const entran = ps.filter((_p, i) => esc[i] > 0 && real[i] === 0)
  const salen = ps.filter((_p, i) => esc[i] === 0 && real[i] > 0)
  const otrosPct = e.otros / e.validos * 100
  const minimo = Math.min(...ps.map(p => p.votos))
  const i0 = esc.indexOf(Math.max(...esc)), r0 = real.indexOf(Math.max(...real))
  // Ejemplo de la tabla de D'Hondt: los cinco más votados, 7 escaños, como una provincia mediana
  const ej = [...ps].sort((a, b) => b.votos - a.votos).slice(0, 5), E = 7, DIV = 6
  const cocientes = ej.flatMap((p, i) => Array.from({ length: DIV }, (_, d) => ({ i, d, q: p.votos / (d + 1) }))).sort((a, b) => b.q - a.q)
  const ganan = new Set(cocientes.slice(0, E).map(c => `${c.i}-${c.d}`))
  const escEj = ej.map((_, i) => cocientes.slice(0, E).filter(c => c.i === i).length)
  return <div className="graficos">
    <Card t="Cómo funciona D'Hondt" wide lead={<>Los votos de cada partido se dividen entre 1, 2, 3… y los escaños van a los cocientes más altos. Ejemplo con los votos de toda España del {fechaDe(e)} y 7 escaños, como una provincia mediana: {ej.map((p, i) => `${p.id} ${escEj[i]}`).join(', ')}.{escEj.filter(x => x === 0).length ? <> Con el {pct(ej[escEj.indexOf(0)].votos / e.validos * 100)} de los votos, {ej[escEj.indexOf(0)].id} se queda sin nada.</> : ''}</>}>
      <div className="dh-tabla" role="table" aria-label="Tabla de cocientes de D'Hondt">
        <div className="dh-f dh-cab" role="row"><span role="columnheader" />{Array.from({ length: DIV }, (_, d) => <span key={d} role="columnheader">÷{d + 1}</span>)}<span role="columnheader">Escaños</span></div>
        {ej.map((p, i) => <div className="dh-f" key={p.id} role="row" style={{ ['--c' as string]: vivo(p.color) }}>
          <span className="dh-p" role="rowheader"><i />{p.id}</span>
          {Array.from({ length: DIV }, (_, d) => { const k = `${i}-${d}`, n = cocientes.findIndex(c => c.i === i && c.d === d); return <span key={d} role="cell" className={ganan.has(k) ? 'dh-gana' : ''} style={{ animationDelay: `${n * 0.12}s` }}>{nf(Math.round(p.votos / (d + 1) / 1000))} mil{ganan.has(k) && <sup>{n + 1}º</sup>}</span> })}
          <b role="cell">{escEj[i]}</b>
        </div>)}
      </div>
      <p className="nota">En las elecciones reales el reparto se hace en cada una de las 52 provincias con sus propios votos, y solo entran los partidos con al menos el 3 % en esa provincia.</p>
    </Card>
    <Card t="El mismo voto, otro reparto" wide lead={<>Los 350 escaños repartidos con los votos del {fechaDe(e)}, pero con otras reglas. Elige una:</>}>
      <div className="sistemas" role="radiogroup" aria-label="Sistema de reparto">
        {SIS.map(s => <button key={s.id} role="radio" aria-checked={sis === s.id} className={sis === s.id ? 'is-on' : ''} onClick={() => setSis(s.id)}><b>{s.corto}</b><small>{s.nombre}</small></button>)}
      </div>
      <label className={`barrera ${sis === 'real' ? 'is-off' : ''}`}><input type="checkbox" checked={barrera} disabled={sis === 'real'} onChange={ev => setBarrera(ev.target.checked)} /> Con barrera: solo entran los partidos con al menos el 3 % de los votos de toda España</label>
      <Hemiciclo titulo={`Congreso con el reparto «${SIS.find(s => s.id === sis)!.corto}»`} partidos={ps.map(p => ({ id: p.id, nombre: p.id, color: p.color }))} escanos={esc} sel={sel} onSel={setSel} />
      {sis !== 'real' && <p className="lead">{gana && gana.d > 0 ? <>Frente al reparto real, <b>{gana.p.id}</b> ganaría {gana.d} escaño{gana.d === 1 ? '' : 's'}{pierde && pierde.d < 0 ? <> y <b>{pierde.p.id}</b> perdería {-pierde.d}</> : ''}. </> : 'Saldría lo mismo que el reparto real. '}
        {entran.length > 0 && <>Entrarían {entran.map(p => p.id).join(', ')}. </>}{salen.length > 0 && <>Se quedarían fuera {salen.map(p => p.id).join(', ')}. </>}
        El primero, {ps[i0].id}, tendría {esc[i0]} escaños, {esc[i0] >= 176 ? 'mayoría absoluta' : `a ${176 - esc[i0]} de la mayoría`}{real[r0] >= 176 && esc[i0] < 176 ? <> (con el reparto real {ps[r0].id} sí la tuvo)</> : ''}.</p>}
    </Card>
    <Card t="Quién gana y quién pierde" lead={sis === 'real' ? 'Elige otro reparto para ver la diferencia.' : <>Escaños con «{SIS.find(s => s.id === sis)!.corto}» menos escaños reales.</>}>
      {dif.length ? <Barras titulo="Diferencia de escaños frente al reparto real" fmt={x => (x > 0 ? '+' : '') + nf(x)} limite={20} items={dif.map(({ p, d }) => ({ id: p.id, nombre: p.id, valor: d, color: vivo(p.color) }))} /> : <p className="nota">Sin diferencias.</p>}
    </Card>
    <Card t="¿Es culpa de D'Hondt?" lead={<>Pasar de las provincias a un solo distrito, manteniendo D'Hondt, mueve <b>{nf(porProv)}</b> escaños; cambiar después D'Hondt por el reparto proporcional puro mueve {porFormula === 0 ? 'ninguno más' : <><b>{nf(porFormula)}</b> más</>}{barrera ? ' (con la barrera del 3 %)' : ''}. {porProv > porFormula ? 'Lo que más pesa es repartir en 52 circunscripciones, muchas con pocos escaños.' : 'La fórmula pesa tanto como el tamaño de las circunscripciones.'}</>}>
      <div className="efectos">
        <div><span style={{ width: `${porProv / Math.max(porProv, porFormula, 1) * 100}%` }} /><b>{nf(porProv)}</b> escaños por las provincias</div>
        <div><span style={{ width: `${porFormula / Math.max(porProv, porFormula, 1) * 100}%` }} /><b>{nf(porFormula)}</b> escaños por la fórmula D'Hondt</div>
      </div>
      <p className="nota">Cada provincia elige al menos dos diputados (Ceuta y Melilla, uno) y el resto se reparte por población; en las provincias pequeñas hace falta mucho más que el 3 % para sacar un escaño. En «Evolución» está esta cuenta para todas las elecciones.</p>
    </Card>
    <Card t="Cómo leer esta simulación" wide>
      <ul className="avisos">
        <li>Es aritmética con los mismos votos. Con otras reglas la gente también votaría distinto (menos voto útil, por ejemplo), así que no es una predicción.</li>
        <li>La fuente solo desglosa las candidaturas con más de {nf(minimo)} votos. Las demás sumaban {nf(e.otros)} votos ({pct(otrosPct, 2)}) y no entran en el reparto simulado; alguna podría haber sacado un escaño.</li>
        {e.soloResidentes && <li>Votos de residentes en España (aún sin el voto desde el extranjero) y escrutinio provisional{e.escrutado && e.escrutado < 100 ? ` al ${nf(e.escrutado, 2)} %` : ''}. Los escaños reales pueden variar un poco en el escrutinio definitivo.</li>}
        <li>El proporcional puro usa cuota Hare y restos mayores; D'Hondt en un distrito, la misma fórmula de la ley pero sin provincias.</li>
      </ul>
    </Card>
  </div>
}

function Suma({ e }: { e: Eleccion }) {
  const ps = e.partidos
  const [sis, setSis] = useState<Sistema>('real'), [on, setOn] = useState<Set<string>>(new Set())
  const esc = repartir(ps, sis, false, e.validos)
  const lista = ps.map((p, i) => ({ p, e: esc[i] })).filter(x => x.e > 0).sort((a, b) => b.e - a.e)
  const total = lista.filter(x => on.has(x.p.id)).reduce((s, x) => s + x.e, 0)
  const flip = (id: string) => { const s = new Set(on); s.has(id) ? s.delete(id) : s.add(id); setOn(s) }
  let x = 0
  return <div className="graficos">
    <Card t={`¿Quién suma 176? · ${añoDe(e.clave)}`} wide lead={<>Toca los partidos para sumar sus escaños. Hacen falta 176 para la mayoría absoluta; en una segunda votación de investidura basta con más síes que noes.</>}>
      <div className="sistemas mini" role="radiogroup" aria-label="Escaños">
        {SIS.filter(s => s.id !== 'dhondt').map(s => <button key={s.id} role="radio" aria-checked={sis === s.id} className={sis === s.id ? 'is-on' : ''} onClick={() => setSis(s.id)}><b>{s.id === 'real' ? 'Escaños reales' : 'Proporcional puro'}</b></button>)}
      </div>
      <div className="suma-barra" aria-live="polite">
        {lista.filter(l => on.has(l.p.id)).map(l => { const w = l.e / 350 * 100, s0 = x; x += w; return <motion.span key={l.p.id} initial={{ width: 0 }} animate={{ width: `${w}%` }} style={{ left: `${s0}%`, background: vivo(l.p.color) }} /> })}
        <i style={{ left: `${176 / 350 * 100}%` }} />
      </div>
      <p className={`suma-t ${total >= 176 ? 'si' : ''}`}><b>{total}</b> escaños {total >= 176 ? `· mayoría absoluta (${total - 176} de margen)` : total ? `· faltan ${176 - total}` : ''}</p>
      <div className="chips">
        {lista.map(({ p, e: n }) => <button key={p.id} className={on.has(p.id) ? 'is-on' : ''} onClick={() => flip(p.id)} aria-pressed={on.has(p.id)} style={{ ['--c' as string]: vivo(p.color) }}><i />{p.id}<b>{n}</b></button>)}
        {on.size > 0 && <button className="limpiar" onClick={() => setOn(new Set())}>Quitar todos</button>}
      </div>
      <p className="nota">Solo suma escaños: no dice qué acuerdos son posibles ni probables.</p>
    </Card>
  </div>
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/elecciones.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const [h0, k0] = location.hash.slice(1).split('/')
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'resultados')
  const [k, setK] = useState<string | null>(k0 ?? null)
  const clave = k && d?.elecciones.some(e => e.clave === k) ? k : d?.ultima ?? null
  useEffect(() => { if (d) history.replaceState(null, '', `#${sec}${clave && clave !== d.ultima && sec !== 'evolucion' ? '/' + clave : ''}`) }, [sec, clave, d])
  const go = (s: Sec) => { setSec(s); scrollTo({ top: 0, behavior: 'smooth' }) }
  const curi = useMemo(() => {
    if (!d) return []
    const es = d.elecciones, e = es.find(x => x.clave === d.ultima)!, ps = e.partidos
    const pr = repartir(ps, 'proporcional', false, e.validos)
    const nulosBl = (e.blancos ?? 0) + (e.nulos ?? 0)
    const masVot = [...ps].sort((a, b) => b.votos - a.votos)
    const sinEsc = ps.filter(p => p.escanos === 0).reduce((s, p) => s + p.votos, 0) + e.otros
    const record = es.reduce((m, x) => (x.partidos[0].escanos > m.partidos[0].escanos ? x : m))
    return [
      <>Votaron en blanco o nulo <b>{nf(nulosBl)}</b> personas el {fechaDe(e)}: más que los votos de {masVot.find(p => p.votos < nulosBl)?.id ?? '—'}.</>,
      <>Los votos a candidaturas que no sacaron escaño suman <b>{nf(sinEsc)}</b>, el {pct(sinEsc / e.validos * 100)} de los válidos.</>,
      <>Con un reparto proporcional puro, {ps.filter((p, i) => pr[i] !== p.escanos).length} de las {ps.length} candidaturas desglosadas tendrían otro número de escaños.</>,
      <>El récord de escaños de un partido desde 1977 es de {record.partidos[0].id} en {añoDe(record.clave)}: <b>{record.partidos[0].escanos}</b>.</>,
    ]
  }, [d])
  if (err) return <main className="eco boot"><p>No se han podido cargar los resultados. Vuelve a intentarlo en un rato.</p></main>
  if (!d || !clave) return <main className="eco boot"><Landmark size={28} /><p>Cargando los resultados…</p></main>
  const i = d.elecciones.findIndex(e => e.clave === clave), e = d.elecciones[i], ant = d.elecciones[i - 1]
  const ult = d.elecciones.find(x => x.clave === d.ultima)!
  const prov = ult.escrutado != null && ult.escrutado < 100
  return (
    <main className="eco">
      <header className="top">
        <div className="brand">
          <a className="home-link" href="../index.html">España en datos</a>
          <h1>Elecciones</h1>
          <p>Generales al Congreso desde 1977 · la última, {fechaLarga(ult.fecha)}{prov ? ' (escrutinio provisional)' : ''}</p>
        </div>
      </header>
      <nav className="menu" aria-label="Secciones">
        {SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}
      </nav>
      {sec !== 'evolucion' && <Selector es={d.elecciones} k={clave} setK={setK} />}
      <motion.div key={sec + (sec === 'evolucion' ? '' : clave)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'resultados' && <Resultados e={e} ant={ant} go={go} />}
        {sec === 'sin-dhondt' && <Simulacion e={e} />}
        {sec === 'suma' && <Suma e={e} />}
        {sec === 'evolucion' && <Evolucion es={d.elecciones} ver={(c: string) => { setK(c); go('resultados') }} />}
      </motion.div>
      {sec === 'resultados' && clave === d.ultima && <Curiosidades titulo="¿Sabías que…?" items={curi} />}
      <Fuentes ids={[]} pre="Fuente" extra={[
        { n: 'Wikipedia · Elecciones generales de España (CC BY-SA 4.0): un artículo por elección, que recoge el escrutinio oficial', u: `https://es.wikipedia.org/wiki/Elecciones_generales_de_Espa%C3%B1a_de_${d.ultima}` },
        { n: 'Ministerio del Interior · Resultados provisionales 29-N', u: 'https://resultados.29neleccionesgenerales.es/' },
      ]} />
      <p className="src">Datos revisados cada día. La web de resultados del Ministerio del Interior y su portal Infoelectoral no permiten la descarga automática, así que los datos se toman de Wikipedia, que copia el escrutinio oficial; de cada elección se usa la tabla nacional solo si sus escaños suman 350. Los cambios de escaños se comparan por sigla: un partido que cambia de nombre o va en otra coalición cuenta como nuevo. Aún sin resultados por provincia ni del Senado.</p>
    </main>
  )
}
