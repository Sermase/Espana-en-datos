import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { BotonVisor } from '../comun/BotonVisor'
import { BarChart3, TrainFront } from 'lucide-react'
import { Barras, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { Vias, COLOR_TIPO, type Tren } from './Vias'
import { Curiosidades } from '../Curiosidades'
import { primero, puesto, ultimo, extremo } from '../comun/curios'

type S = (number | null)[]
type Datos = {
  fecha: string
  gtfs?: { dia: string; paradas: [string, number, number][]; trenes: Tren[] }
  km?: { años: string[]; nombres: Record<string, string>; series: Record<string, S> }
  viajeros?: { años: string[]; es: S }
}
const SECCIONES = [
  { id: 'ahora', nombre: 'Los trenes de ahora', icon: TrainFront },
  { id: 'viajeros', nombre: 'Viajeros', icon: BarChart3 },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#8fb4ff'

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Ahora({ d }: { d: Datos }) {
  const g = d.gtfs
  const [sel, setSel] = useState<number | null>(null)
  if (!g?.trenes.length) return <p className="nota">Sin horarios de hoy.</p>
  const tipos = Object.entries(g.trenes.reduce<Record<string, number>>((a, t) => { a[t.t] = (a[t.t] ?? 0) + 1; return a }, {})).sort((a, b) => b[1] - a[1])
  const paradas = new Map<number, number>(); for (const t of g.trenes) for (const p of t.p) paradas.set(p[0], (paradas.get(p[0]) ?? 0) + 1)
  const top = [...paradas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  return <div className="graficos">
    <Card t="Los trenes de ahora" wide lead={<>Hoy tienen horario <b>{nf(g.trenes.length)} trenes</b> de alta velocidad y larga distancia de Renfe. Cada punto es un tren donde debería estar según su horario: en rojo los AVE y AVLO, en amarillo Alvia, Avant, Euromed e Intercity, en azul el resto. Toca uno.</>}>
      <Vias paradas={g.paradas} trenes={g.trenes} sel={sel} onSel={setSel} />
      <p className="nota">Horarios GTFS de Renfe (data.renfe.com, CC BY 4.0) del día {g.dia.slice(6)}/{g.dia.slice(4, 6)}. No es la posición real: retrasos, cancelaciones y trenes de otras empresas (Iryo, Ouigo) no salen.</p>
    </Card>
    <Card t="Por tipo de tren" lead="Trenes con horario hoy.">
      <Barras titulo="Trenes de hoy por tipo" fmt={x => nf(x)} items={tipos.map(([t, n]) => ({ id: t, nombre: t || 'Sin nombre', valor: n, color: COLOR_TIPO(t) }))} />
    </Card>
    <Card t="Las estaciones con más paradas" lead="Cuántos de los trenes de hoy paran en cada estación.">
      <Barras titulo="Paradas de hoy por estación" fmt={x => nf(x)} limite={12} items={top.map(([i, n]) => ({ id: String(i), nombre: g.paradas[i][0], valor: n, color: ACC }))} />
    </Card>
  </div>
}

function Viajeros({ d }: { d: Datos }) {
  const k = d.km, v = d.viajeros
  return <div className="graficos">
    {k?.series.ES && <Card t="Cuánto viajamos en tren" wide lead="Kilómetros recorridos en tren al año por habitante, en cada país europeo. Dale al botón.">
      <Liston años={k.años} series={k.series} nombres={k.nombres} acc={ACC} titulo="Kilómetros en tren por habitante" dec={0} paso={500} unidad=" km"
        frase={(a, x, r, t) => x != null ? <>En {a}, cada habitante de España recorrió de media <b>{nf(x)} km</b> en tren: puesto {r} de {t}.</> : <>Sin dato de España en {a}.</>} />
      <p className="nota">Eurostat (rail_pa_total, viajeros-km) dividido entre la población de cada país.</p>
    </Card>}
    {v && <Card t="Viajeros al año" lead="Millones de viajeros de tren en España (cercanías incluidas).">
      <LineChart titulo="Viajeros de tren al año, millones" alto={220} yMin={0} fy={x => nf(x)} fx={x => String(x)} series={[{ id: 'v', nombre: 'Viajeros', color: ACC, datos: v.años.map((a, i) => [+a, v.es[i]] as [number, number]).filter(x => x[1] != null) }]} />
    </Card>}
  </div>
}

/** «¿Sabías que…?» de los trenes: horarios de hoy (GTFS de Renfe) y series de Eurostat */
function curiosidades(d: Datos) {
  const g = d.gtfs, nom = (i: number) => g?.paradas[i]?.[0] ?? ''
  const hm = (s: number) => `${Math.floor(s / 3600) % 24}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`
  const dur = (t: Tren) => t.p.at(-1)![1] - t.p[0][2]
  const largo = g?.trenes.filter(t => t.p.length > 1).sort((a, b) => dur(b) - dur(a))[0]
  const paradas = g?.trenes.filter(t => t.p.length > 1).sort((a, b) => b.p.length - a.p.length)[0]
  const prim = g?.trenes.filter(t => t.p.length > 1).sort((a, b) => a.p[0][2] - b.p[0][2])[0]
  const km = d.km ? puesto({ años: d.km.años, series: d.km.series, nombres: d.km.nombres }) : null
  const v1 = ultimo(d.viajeros?.es), v0 = primero(d.viajeros?.es), vmin = extremo(d.viajeros?.es, false)
  return [
    largo && <>El viaje más largo de hoy es el {largo.t} {largo.n}, de {nom(largo.p[0][0])} a {nom(largo.p.at(-1)![0])}: <b>{Math.floor(dur(largo) / 3600)} h {Math.round(dur(largo) % 3600 / 60)} min</b>.</>,
    paradas && <>El que más para: el {paradas.t} {paradas.n}, con <b>{paradas.p.length} paradas</b> entre {nom(paradas.p[0][0])} y {nom(paradas.p.at(-1)![0])}.</>,
    prim && <>El primero en salir es el {prim.t} {prim.n}, a las <b>{hm(prim.p[0][2])}</b> desde {nom(prim.p[0][0])}.</>,
    km && <>Cada español viaja en tren {nf(km.v)} km al año: puesto {km.puesto} de {km.de} países ({km.año}). Los que más, en {km.primero.n} ({nf(km.primero.v)} km).</>,
    v1 && vmin && d.viajeros && vmin[0] !== v1[0] && <>En {d.viajeros.años[vmin[0]]} el tren tocó fondo con {nf(vmin[1])} millones de viajeros; en {d.viajeros.años[v1[0]]}, <b>{nf(v1[1])} millones</b>{v0 && v1[1] > v0[1] ? `, récord desde ${d.viajeros.años[v0[0]]}` : ''}.</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/trenes.json').then(r => r.json()).then((x: Datos) => {
    // por si los datos traen el mismo tren repetido
    if (x.gtfs) { const v = new Set<string>(); x.gtfs.trenes = x.gtfs.trenes.filter(t => { const k = t.n + '|' + t.p[0][2] + '|' + t.p[t.p.length - 1][0]; if (v.has(k)) return false; v.add(k); return true }) }
    setD(x)
  }, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'ahora')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><TrainFront size={28} /><p>Cargando…</p></main>
  const v = d.viajeros, iv = v ? v.es.reduce<number>((a, x, i) => (x != null ? i : a), -1) : -1
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Trenes</h1>
        <p>Los trenes de alta velocidad y larga distancia que circulan ahora según su horario, y cuánto viajamos en tren</p>
      </div></header>
      <BotonVisor capa="trenes" texto="Ver los trenes ahora mismo" />
      <div className="kpis">
        {d.gtfs && <div className="kpi"><span className="kpi-l">Trenes con horario hoy</span><span className="kpi-v">{nf(d.gtfs.trenes.length)}</span><span className="kpi-d">alta velocidad y larga distancia de Renfe</span></div>}
        {iv >= 0 && <div className="kpi"><span className="kpi-l">Viajeros al año</span><span className="kpi-v">{nf(v!.es[iv]!)} M</span><span className="kpi-d">en {v!.años[iv]}</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'ahora' && <Ahora d={d} />}
        {sec === 'viajeros' && <Viajeros d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Renfe · horarios GTFS de alta velocidad y larga distancia (data.renfe.com, CC BY 4.0)', u: 'https://data.renfe.com/' },
        { n: 'Eurostat · viajeros de ferrocarril (rail_pa_total) y población (tps00001)', u: 'https://ec.europa.eu/eurostat/web/transport/database' },
      ]} />
      <p className="src">Los horarios se renuevan cada día.</p>
    </main>
  )
}
