import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Calculator, History, Landmark, Scale } from 'lucide-react'
import { Barras, ColApiladas, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Curiosidades } from '../Curiosidades'
import { Hemiciclo } from './Hemiciclo'
import { repartir, vivo, type Partido, type Sistema } from './reparto'

type Hist = { clave: string; fecha: string; participacion: number | null; partidos: { id: string; votos: number | null; pct: number | null; escanos: number }[] }
type Datos = {
  fecha: string; ultima: string; fechaUltima: string; historia: Hist[]
  nacional: { partidos: Partido[]; validos: number; blancos: number; nulos: number; votantes: number; censo: number; abstencion: number; participacion: number; escrutado?: number; otros: number | null }
}
const SECCIONES = [
  { id: 'resultados', nombre: 'Resultados', icon: Landmark },
  { id: 'sin-dhondt', nombre: "Sin D'Hondt", icon: Scale },
  { id: 'suma', nombre: '¿Quién suma 176?', icon: Calculator },
  { id: 'historia', nombre: 'Desde 1977', icon: History },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const SIS: { id: Sistema; nombre: string; corto: string }[] = [
  { id: 'real', nombre: "D'Hondt en cada provincia, como manda la ley", corto: 'Real' },
  { id: 'dhondt', nombre: 'La misma fórmula, con toda España como un solo distrito', corto: "D'Hondt en un distrito" },
  { id: 'proporcional', nombre: 'Cada partido, su parte exacta de los 350', corto: 'Proporcional puro' },
]
const pct = (v: number, d = 1) => `${nf(v, d)} %`
const fechaLarga = (f: string) => new Date(f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
const añoDe = (c: string) => c.replace('A', ' (abr.)').replace('N', ' (nov.)')

function Card({ t, lead, children, wide, fuente }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean; fuente?: ReactNode }) {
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

function Resultados({ d, go }: { d: Datos; go: (s: Sec) => void }) {
  const n = d.nacional, ps = n.partidos, [sel, setSel] = useState<string | null>(null)
  const orden = [...ps].sort((a, b) => b.escanos - a.escanos)
  const primero = orden[0], segundo = orden[1]
  const conEsc = ps.filter(p => p.escanos > 0)
  const precio = conEsc.map(p => ({ p, v: p.votos / p.escanos })).sort((a, b) => b.v - a.v)
  const sinEsc = ps.filter(p => p.escanos === 0).sort((a, b) => b.votos - a.votos)[0]
  const cambios = ps.filter(p => p.dif != null && p.dif !== 0)
  const nuevos = ps.filter(p => p.dif == null && p.escanos > 0)
  return <div className="graficos">
    <div className="kpis is-wide">
      <div className="kpi"><span className="kpi-l">Participación</span><span className="kpi-v">{pct(n.participacion, 2)}</span><span className="kpi-d">{nf(n.votantes)} votantes de {nf(n.censo)}</span></div>
      <div className="kpi"><span className="kpi-l">Más escaños</span><span className="kpi-v">{primero.id} · {primero.escanos}</span><span className="kpi-d">{primero.escanos >= 176 ? 'mayoría absoluta' : `a ${176 - primero.escanos} de la mayoría absoluta`}</span></div>
      <div className="kpi"><span className="kpi-l">Segundo</span><span className="kpi-v">{segundo.id} · {segundo.escanos}</span><span className="kpi-d">{nf(primero.escanos - segundo.escanos)} escaños menos que {primero.id}</span></div>
      <div className="kpi"><span className="kpi-l">Partidos con escaño</span><span className="kpi-v">{conEsc.length}</span><span className="kpi-d">{n.escrutado && n.escrutado < 100 ? `escrutado el ${nf(n.escrutado, 2)} %` : 'escrutinio completo'}</span></div>
    </div>
    <Card t={`El Congreso que sale del ${fechaLarga(d.fechaUltima)}`} wide lead={<>{primero.id} gana <b>{primero.escanos}</b> escaños con el {pct(primero.votos / n.validos * 100)} de los votos, y {segundo.id} <b>{segundo.escanos}</b> con el {pct(segundo.votos / n.validos * 100)}. {primero.escanos < 176 ? <>Nadie llega a 176: <button className="enlace" onClick={() => go('suma')}>prueba quién suma</button>.</> : 'Tiene mayoría absoluta.'}</>}>
      <Hemiciclo titulo="Escaños en el Congreso" partidos={ps.map(p => ({ id: p.id, nombre: p.id, color: p.color }))} escanos={ps.map(p => p.escanos)} sel={sel} onSel={setSel} />
    </Card>
    <Card t="Votos y escaños no son lo mismo" lead={<>Con el sistema actual, los dos primeros partidos tienen más parte del Congreso que de los votos. <button className="enlace" onClick={() => go('sin-dhondt')}>¿Y sin D'Hondt?</button></>}>
      <VotosEscanos ps={ps} esc={ps.map(p => p.escanos)} validos={n.validos} />
    </Card>
    <Card t="Lo que cuesta un escaño" lead={<>Votos por escaño ganado. A {precio[0].p.id} cada escaño le cuesta <b>{nf(precio[0].v)}</b> votos; a {precio[precio.length - 1].p.id}, {nf(precio[precio.length - 1].v)}.{sinEsc && <> {sinEsc.id} se queda sin escaño con {nf(sinEsc.votos)} votos.</>}</>}>
      <Barras titulo="Votos por escaño" fmt={v => nf(v)} limite={14} unidad="Votos por cada escaño ganado" items={precio.map(({ p, v }) => ({ id: p.id, nombre: p.id, valor: Math.round(v), color: vivo(p.color) }))} />
    </Card>
    {cambios.length > 0 && <Card t="Qué cambia desde 2023" lead={<>Escaños ganados o perdidos respecto a las generales anteriores{nuevos.length ? <>. Se estrenan como candidatura {nuevos.map(p => p.id).join(', ')}</> : ''}.</>}>
      <Barras titulo="Cambio de escaños desde 2023" fmt={v => (v > 0 ? '+' : '') + nf(v)} items={cambios.sort((a, b) => (b.dif ?? 0) - (a.dif ?? 0)).map(p => ({ id: p.id, nombre: p.id, valor: p.dif ?? 0, color: vivo(p.color) }))} />
    </Card>}
    <Card t="Todos los votos" lead={<>Votos de cada candidatura. Hubo además {nf(n.blancos)} votos en blanco y {nf(n.nulos)} nulos.</>}>
      <Barras titulo="Votos por candidatura" fmt={v => nf(v)} limite={10} suma items={[...ps].sort((a, b) => b.votos - a.votos).map(p => ({ id: p.id, nombre: p.id, sub: p.nombre !== p.id ? p.nombre : undefined, valor: p.votos, color: vivo(p.color) }))} />
    </Card>
  </div>
}

function Simulacion({ d }: { d: Datos }) {
  const n = d.nacional, ps = n.partidos
  const [sis, setSis] = useState<Sistema>('proporcional'), [barrera, setBarrera] = useState(false), [sel, setSel] = useState<string | null>(null)
  const real = ps.map(p => p.escanos), dh = repartir(ps, 'dhondt', barrera, n.validos), pr = repartir(ps, 'proporcional', barrera, n.validos)
  const esc = sis === 'real' ? real : sis === 'dhondt' ? dh : pr
  const dif = ps.map((p, i) => ({ p, d: esc[i] - real[i] })).filter(x => x.d !== 0).sort((a, b) => b.d - a.d)
  const gana = dif[0], pierde = dif[dif.length - 1]
  const mov = (a: number[], b: number[]) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / 2
  const porProv = mov(dh, real), porFormula = mov(pr, dh)
  const entran = ps.filter((_p, i) => esc[i] > 0 && real[i] === 0)
  const salen = ps.filter((_p, i) => esc[i] === 0 && real[i] > 0)
  const otrosPct = n.otros ? n.otros / n.validos * 100 : 0
  const minimo = Math.min(...ps.map(p => p.votos))
  return <div className="graficos">
    <Card t="El mismo voto, otro reparto" wide lead={<>Los 350 escaños repartidos con los votos del {fechaLarga(d.fechaUltima)}, pero con otras reglas. Elige una:</>}>
      <div className="sistemas" role="radiogroup" aria-label="Sistema de reparto">
        {SIS.map(s => <button key={s.id} role="radio" aria-checked={sis === s.id} className={sis === s.id ? 'is-on' : ''} onClick={() => setSis(s.id)}><b>{s.corto}</b><small>{s.nombre}</small></button>)}
      </div>
      <label className={`barrera ${sis === 'real' ? 'is-off' : ''}`}><input type="checkbox" checked={barrera} disabled={sis === 'real'} onChange={e => setBarrera(e.target.checked)} /> Con barrera: solo entran los partidos con al menos el 3 % de los votos de toda España</label>
      <Hemiciclo titulo={`Congreso con el reparto «${SIS.find(s => s.id === sis)!.corto}»`} partidos={ps.map(p => ({ id: p.id, nombre: p.id, color: p.color }))} escanos={esc} sel={sel} onSel={setSel} />
      {sis !== 'real' && <p className="lead">{gana && gana.d > 0 ? <>Frente al reparto real, <b>{gana.p.id}</b> ganaría {gana.d} escaño{gana.d === 1 ? '' : 's'}{pierde && pierde.d < 0 ? <> y <b>{pierde.p.id}</b> perdería {-pierde.d}</> : ''}. </> : 'Saldría lo mismo que el reparto real. '}
        {entran.length > 0 && <>Entrarían {entran.map(p => p.id).join(', ')}. </>}{salen.length > 0 && <>Se quedarían fuera {salen.map(p => p.id).join(', ')}. </>}
        {(() => { const i0 = esc.indexOf(Math.max(...esc)); return <>El primero tendría {esc[i0]} escaños, {esc[i0] >= 176 ? 'mayoría absoluta' : `a ${176 - esc[i0]} de la mayoría`}.</> })()}</p>}
    </Card>
    <Card t="Quién gana y quién pierde" lead={sis === 'real' ? 'Elige otro reparto para ver la diferencia.' : <>Escaños con «{SIS.find(s => s.id === sis)!.corto}» menos escaños reales.</>}>
      {dif.length ? <Barras titulo="Diferencia de escaños frente al reparto real" fmt={v => (v > 0 ? '+' : '') + nf(v)} limite={20} items={dif.map(({ p, d }) => ({ id: p.id, nombre: p.id, valor: d, color: vivo(p.color) }))} /> : <p className="nota">Sin diferencias.</p>}
    </Card>
    <Card t="¿Es culpa de D'Hondt?" lead={<>En buena parte, no. Pasar de las provincias a un solo distrito, manteniendo D'Hondt, mueve <b>{nf(porProv)}</b> escaños; cambiar después D'Hondt por el reparto proporcional puro mueve {porFormula === 0 ? 'ninguno más' : <><b>{nf(porFormula)}</b> más</>}{barrera ? ' (con la barrera del 3 %)' : ''}. {porProv > porFormula ? 'Lo que más pesa es repartir en 52 circunscripciones, muchas con pocos escaños.' : 'La fórmula pesa tanto como el tamaño de las circunscripciones.'}</>}>
      <div className="efectos">
        <div><span style={{ width: `${porProv / Math.max(porProv, porFormula, 1) * 100}%` }} /><b>{nf(porProv)}</b> escaños por las provincias</div>
        <div><span style={{ width: `${porFormula / Math.max(porProv, porFormula, 1) * 100}%` }} /><b>{nf(porFormula)}</b> escaños por la fórmula D'Hondt</div>
      </div>
      <p className="nota">Cada provincia elige al menos dos diputados (Ceuta y Melilla, uno) y el resto se reparte por población; en las provincias pequeñas hace falta mucho más que el 3 % para sacar un escaño.</p>
    </Card>
    <Card t="Cómo leer esta simulación" wide>
      <ul className="avisos">
        <li>Es aritmética con los mismos votos. Con otras reglas la gente también votaría distinto (menos voto útil, por ejemplo), así que no es una predicción.</li>
        <li>La fuente solo desglosa las candidaturas con más de {nf(minimo)} votos. Las demás sumaban {n.otros ? nf(n.otros) : '—'} votos ({pct(otrosPct, 2)}) y no entran en el reparto simulado; alguna podría haber sacado un escaño.</li>
        <li>Votos de residentes en España (sin el voto desde el extranjero) y escrutinio provisional{n.escrutado && n.escrutado < 100 ? ` al ${nf(n.escrutado, 2)} %` : ''}. Los escaños reales pueden variar un poco en el escrutinio definitivo.</li>
        <li>El proporcional puro usa cuota Hare y restos mayores; D'Hondt en un distrito, la misma fórmula de la ley pero sin provincias.</li>
      </ul>
    </Card>
  </div>
}

function Suma({ d }: { d: Datos }) {
  const n = d.nacional, ps = n.partidos
  const [sis, setSis] = useState<Sistema>('real'), [on, setOn] = useState<Set<string>>(new Set())
  const esc = repartir(ps, sis, false, n.validos)
  const lista = ps.map((p, i) => ({ p, e: esc[i] })).filter(x => x.e > 0).sort((a, b) => b.e - a.e)
  const total = lista.filter(x => on.has(x.p.id)).reduce((s, x) => s + x.e, 0)
  const flip = (id: string) => { const s = new Set(on); s.has(id) ? s.delete(id) : s.add(id); setOn(s) }
  let x = 0
  return <div className="graficos">
    <Card t="¿Quién suma 176?" wide lead={<>Toca los partidos para sumar sus escaños. Hacen falta 176 para la mayoría absoluta; en una segunda votación de investidura basta con más síes que noes.</>}>
      <div className="sistemas mini" role="radiogroup" aria-label="Escaños">
        {SIS.filter(s => s.id !== 'dhondt').map(s => <button key={s.id} role="radio" aria-checked={sis === s.id} className={sis === s.id ? 'is-on' : ''} onClick={() => setSis(s.id)}><b>{s.id === 'real' ? 'Escaños reales' : 'Proporcional puro'}</b></button>)}
      </div>
      <div className="suma-barra" aria-live="polite">
        {lista.filter(l => on.has(l.p.id)).map(l => { const w = l.e / 350 * 100, s = x; x += w; return <motion.span key={l.p.id} layout initial={{ width: 0 }} animate={{ width: `${w}%` }} style={{ left: `${s}%`, background: vivo(l.p.color) }} /> })}
        <i style={{ left: `${176 / 350 * 100}%` }} />
      </div>
      <p className={`suma-t ${total >= 176 ? 'si' : ''}`}><b>{total}</b> escaños {total >= 176 ? `· mayoría absoluta (${total - 176} de margen)` : total ? `· faltan ${176 - total}` : ''}</p>
      <div className="chips">
        {lista.map(({ p, e }) => <button key={p.id} className={on.has(p.id) ? 'is-on' : ''} onClick={() => flip(p.id)} aria-pressed={on.has(p.id)} style={{ ['--c' as string]: vivo(p.color) }}><i />{p.id}<b>{e}</b></button>)}
        {on.size > 0 && <button className="limpiar" onClick={() => setOn(new Set())}>Quitar todos</button>}
      </div>
      <p className="nota">Solo suma escaños: no dice qué acuerdos son posibles ni probables.</p>
    </Card>
  </div>
}

function Historia({ d }: { d: Datos }) {
  const h = [...d.historia].sort((a, b) => a.fecha.localeCompare(b.fecha))
  const xs = h.map(e => añoDe(e.clave))
  const top = (e: Hist, k: number) => [...e.partidos].sort((a, b) => b.escanos - a.escanos)[k]
  const dos = h.map(e => ({ e, a: top(e, 0), b: top(e, 1) }))
  const mayorias = dos.filter(x => x.a.escanos >= 176)
  const ult = dos[dos.length - 1]
  const sumaPct = (e: Hist) => { const p = [...e.partidos].sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0)); return (p[0]?.pct ?? 0) + (p[1]?.pct ?? 0) }
  const minPart = h.reduce((m, e) => ((e.participacion ?? 100) < (m.participacion ?? 100) ? e : m))
  const maxPart = h.reduce((m, e) => ((e.participacion ?? 0) > (m.participacion ?? 0) ? e : m))
  return <div className="graficos">
    <Card t="El partido más votado y el segundo" wide lead={<>Escaños del primer y del segundo partido en cada elección. Ha habido mayoría absoluta {mayorias.length} veces ({mayorias.map(x => `${x.a.id} en ${añoDe(x.e.clave)}`).join(', ')}); en {añoDe(ult.e.clave)} los dos primeros suman {ult.a.escanos + ult.b.escanos}.</>}>
      <ColApiladas titulo="Escaños de los dos primeros partidos y del resto" xs={xs} fy={v => nf(v)} unidad="escaños" alto={260} tramos={[
        { id: 'a', nombre: 'Primer partido', color: '#d9e4ec', v: dos.map(x => x.a.escanos) },
        { id: 'b', nombre: 'Segundo partido', color: '#7d8c99', v: dos.map(x => x.b.escanos) },
        { id: 'r', nombre: 'Resto', color: '#34444f', v: dos.map(x => 350 - x.a.escanos - x.b.escanos) },
      ]} />
      <p className="nota">{dos.map(x => `${añoDe(x.e.clave)}: ${x.a.id} y ${x.b.id}`).join(' · ')}</p>
    </Card>
    <Card t="Cuánto votan los dos primeros" lead={<>Suma del porcentaje de voto de los dos partidos más votados. En {añoDe(ult.e.clave)}, el {pct(sumaPct(ult.e))}.</>}>
      <LineChart titulo="Porcentaje de voto de los dos partidos más votados" alto={220} fy={v => pct(v, 0)} fx={v => añoDe(h[v].clave)} fxEje={v => añoDe(h[v].clave).slice(0, 4)} ticksX={h.map((_, i) => i).filter(i => i % 3 === 0)} series={[{ id: 's', nombre: 'Dos primeros', color: '#d9e4ec', datos: h.map((e, i) => [i, sumaPct(e)] as [number, number]) }]} />
    </Card>
    <Card t="Participación" lead={<>La más alta, {añoDe(maxPart.clave)} ({pct(maxPart.participacion ?? 0, 2)}); la más baja, {añoDe(minPart.clave)} ({pct(minPart.participacion ?? 0, 2)}).</>}>
      <LineChart titulo="Participación en las generales" alto={220} fy={v => pct(v, 0)} fx={v => añoDe(h[v].clave)} fxEje={v => añoDe(h[v].clave).slice(0, 4)} ticksX={h.map((_, i) => i).filter(i => i % 3 === 0)} yMin={60} series={[{ id: 'p', nombre: 'Participación', color: '#d9e4ec', datos: h.map((e, i) => [i, e.participacion ?? 0] as [number, number]) }]} />
      <p className="nota">Las fichas de años distintos no siempre miden igual (con o sin voto exterior).</p>
    </Card>
  </div>
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/elecciones.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const init = location.hash.slice(1) as Sec
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === init) ? init : 'resultados')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  const curi = useMemo(() => {
    if (!d) return []
    const n = d.nacional, ps = n.partidos
    const pr = repartir(ps, 'proporcional', false, n.validos)
    const nulosBl = n.blancos + n.nulos
    const masVot = [...ps].sort((a, b) => b.votos - a.votos)
    const sinEsc = ps.filter(p => p.escanos === 0).reduce((s, p) => s + p.votos, 0) + (n.otros ?? 0)
    return [
      <>Votaron en blanco o nulo <b>{nf(nulosBl)}</b> personas: más que los votos de {masVot.find(p => p.votos < nulosBl)?.id ?? '—'}.</>,
      <>Los votos a candidaturas que no sacaron escaño suman <b>{nf(sinEsc)}</b>, el {pct(sinEsc / n.validos * 100)} de los válidos.</>,
      <>Con un reparto proporcional puro, {ps.filter((p, i) => pr[i] !== p.escanos).length} de las {ps.length} candidaturas desglosadas tendrían otro número de escaños.</>,
      <>La abstención fue de {nf(n.abstencion)} personas{n.abstencion > masVot[0].votos ? <>, más que los votos del partido más votado</> : ''}.</>,
    ]
  }, [d])
  if (err) return <main className="eco boot"><p>No se han podido cargar los resultados. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Landmark size={28} /><p>Cargando los resultados…</p></main>
  const prov = d.nacional.escrutado != null && d.nacional.escrutado < 100
  return (
    <main className="eco">
      <header className="top">
        <div className="brand">
          <a className="home-link" href="../index.html">España en datos</a>
          <h1>Elecciones</h1>
          <p>Generales del {fechaLarga(d.fechaUltima)} · Congreso de los Diputados{prov ? ' · escrutinio provisional' : ''}</p>
        </div>
      </header>
      <nav className="menu" aria-label="Secciones">
        {SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}
      </nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'resultados' && <Resultados d={d} go={go} />}
        {sec === 'sin-dhondt' && <Simulacion d={d} />}
        {sec === 'suma' && <Suma d={d} />}
        {sec === 'historia' && <Historia d={d} />}
      </motion.div>
      {sec === 'resultados' && <Curiosidades titulo="¿Sabías que…?" items={curi} />}
      <Fuentes ids={[]} pre="Fuente" extra={[
        { n: `Wikipedia · Elecciones generales de España de ${d.ultima} (CC BY-SA 4.0), que recoge el escrutinio del Ministerio del Interior`, u: `https://es.wikipedia.org/wiki/Elecciones_generales_de_Espa%C3%B1a_de_${d.ultima}` },
        { n: 'Ministerio del Interior · Resultados provisionales 29-N', u: 'https://resultados.29neleccionesgenerales.es/' },
      ]} />
      <p className="src">Datos revisados cada día. La web de resultados del Ministerio del Interior y su portal Infoelectoral no permiten la descarga automática, así que los datos se toman de Wikipedia, que copia el escrutinio oficial; la tabla se comprueba (los escaños deben sumar 350) antes de publicarse. Votos de residentes en España, sin el voto exterior. Aún sin resultados por provincia ni del Senado.</p>
    </main>
  )
}
