import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Briefcase, Medal, Trophy } from 'lucide-react'
import { Barras, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { MapaPuntos } from '../geo/MapaPuntos'
import { Podio, type Juegos } from './Podio'
import { Curiosidades } from '../Curiosidades'
import { puesto } from '../comun/curios'

type Datos = {
  fecha: string
  medallas?: { verano: Juegos[]; invierno: Juegos[] }
  deportes?: { n: string; oro: number; plata: number; bronce: number }[]
  estadios?: { id: string; n: string; cap: number; lon: number; lat: number; equipos: string[] }[]
  empleo?: { años: string[]; series: Record<string, (number | null)[]>; nombres: Record<string, string> }
}
const SECCIONES = [
  { id: 'medallas', nombre: 'Medallas olímpicas', icon: Medal },
  { id: 'estadios', nombre: 'Estadios', icon: Trophy },
  { id: 'empleo', nombre: 'Empleo en el deporte', icon: Briefcase },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#5ee6a8'
const DEP: Record<string, string> = { Sailing: 'Vela', Cycling: 'Ciclismo', Athletics: 'Atletismo', Tennis: 'Tenis', Swimming: 'Natación', Canoeing: 'Piragüismo', Judo: 'Judo', Taekwondo: 'Taekwondo', 'Field hockey': 'Hockey hierba', Hockey: 'Hockey hierba', Football: 'Fútbol', Basketball: 'Baloncesto', Handball: 'Balonmano', Gymnastics: 'Gimnasia', 'Water polo': 'Waterpolo', Boxing: 'Boxeo', Wrestling: 'Lucha', Shooting: 'Tiro', Equestrian: 'Hípica', Rowing: 'Remo', Diving: 'Saltos', 'Artistic swimming': 'Natación artística', 'Synchronized swimming': 'Natación sincronizada', Badminton: 'Bádminton', Fencing: 'Esgrima', Triathlon: 'Triatlón', Weightlifting: 'Halterofilia', Karate: 'Kárate', Climbing: 'Escalada', 'Sport climbing': 'Escalada', Archery: 'Tiro con arco', 'Beach volleyball': 'Vóley playa', Volleyball: 'Voleibol', 'Pelota': 'Pelota vasca', Surfing: 'Surf', Golf: 'Golf', Skateboarding: 'Skate', 'Alpine skiing': 'Esquí alpino', Snowboarding: 'Snowboard', 'Figure skating': 'Patinaje artístico', 'Freestyle skiing': 'Esquí acrobático', 'Polo': 'Polo', 'Modern pentathlon': 'Pentatlón moderno' }

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}
const tot = (j: Juegos) => j.oro + j.plata + j.bronce

function Medallas({ d }: { d: Datos }) {
  const [tipo, setTipo] = useState<'verano' | 'invierno'>('verano')
  const m = d.medallas
  if (!m?.verano.length) return <p className="nota">Sin datos de medallas.</p>
  const js = m[tipo], mejor = [...js].sort((a, b) => tot(b) - tot(a))[0]
  const suma = js.reduce((a, j) => a + tot(j), 0), oros = js.reduce((a, j) => a + j.oro, 0)
  const antes92 = m.verano.filter(j => j.año < 1992).reduce((a, j) => a + tot(j), 0)
  const dep = (d.deportes ?? []).map(x => ({ ...x, t: x.oro + x.plata + x.bronce })).sort((a, b) => b.t - a.t || b.oro - a.oro)
  return <div className="graficos">
    <Card t="El podio de cada Juegos" wide lead={<>{tipo === 'verano' ? <>España suma <b>{suma} medallas</b> en los Juegos de verano, {oros} de oro. Antes de Barcelona 1992 había ganado {antes92} en total; solo en Barcelona, {tot(m.verano.find(j => j.año === 1992) ?? mejor)}.</> : <>En los Juegos de invierno, {suma} medallas ({oros} de oro).</>} Toca una torre.</>}>
      <div className="chips"><button className={tipo === 'verano' ? 'is-on' : ''} onClick={() => setTipo('verano')}>Verano</button>{m.invierno.length > 0 && <button className={tipo === 'invierno' ? 'is-on' : ''} onClick={() => setTipo('invierno')}>Invierno</button>}</div>
      <Podio key={tipo} juegos={js} alto={tipo === 'verano' ? 280 : 160} />
      <p className="nota">Wikipedia en inglés («Spain at the Olympics», CC BY-SA 4.0), con el medallero del Comité Olímpico Internacional. Solo se cuentan las filas en las que oro, plata y bronce suman el total.</p>
    </Card>
    {dep.length > 0 && <Card t="Por deporte" wide lead={<>Los deportes que más medallas olímpicas han dado a España: {DEP[dep[0].n] ?? dep[0].n} ({dep[0].t}), {DEP[dep[1]?.n] ?? dep[1]?.n} ({dep[1]?.t}) y {DEP[dep[2]?.n] ?? dep[2]?.n} ({dep[2]?.t}).</>}>
      <div className="dep-lista">{dep.slice(0, 18).map(x => <div key={x.n} className="dep-f"><span>{DEP[x.n] ?? x.n}</span><span className="dep-m">{[...Array(x.oro).fill('o'), ...Array(x.plata).fill('p'), ...Array(x.bronce).fill('b')].map((c, i) => <i key={i} className={`m-${c}`} style={{ animationDelay: `${i * 20}ms` }} />)}</span><b>{x.t}</b></div>)}</div>
    </Card>}
  </div>
}

function Estadios({ d }: { d: Datos }) {
  const e = d.estadios ?? []
  const [sel, setSel] = useState<string | null>(e[0]?.id ?? null)
  if (!e.length) return <p className="nota">Sin datos.</p>
  const plazas = e.reduce((a, x) => a + x.cap, 0)
  return <div className="graficos">
    <Card t="Los estadios" wide lead={<>{e.length} estadios de 5.000 plazas o más con su aforo en Wikidata: <b>{nf(plazas)} asientos</b> en total. El más grande, {e[0].n} ({nf(e[0].cap)}). Toca uno.</>}>
      <MapaPuntos titulo="Estadios por aforo" sel={sel} onSel={setSel} ciudades={false} puntos={e.map(x => ({ id: x.id, lon: x.lon, lat: x.lat, r: 2 + Math.sqrt(x.cap / 1000) * 1.6, color: ACC, n: x.n, sub: <>{nf(x.cap)} plazas{x.equipos.length ? ` · ${x.equipos.join(', ')}` : ''}</> }))} />
      <p className="nota">Wikidata (CC0). El aforo es el anotado allí; puede no estar al día tras una reforma.</p>
    </Card>
    <Card t="Los más grandes" lead="Por aforo.">
      <Barras titulo="Estadios con más plazas" fmt={x => nf(x)} limite={15} items={e.map(x => ({ id: x.id, nombre: x.n, sub: x.equipos[0], valor: x.cap, color: ACC, destacado: x.id === sel, onClick: () => setSel(x.id) }))} />
    </Card>
  </div>
}

function Empleo({ d }: { d: Datos }) {
  const em = d.empleo
  if (!em?.series.ES) return <p className="nota">Sin datos.</p>
  return <div className="graficos">
    <Card t="Trabajar en el deporte" wide lead="Personas que trabajan en el deporte (en clubes, gimnasios e instalaciones, o como deportistas y entrenadores en cualquier sector), en porcentaje del empleo total.">
      <Liston años={em.años} series={em.series} nombres={em.nombres} acc={ACC} titulo="Empleo en el deporte, % del total" dec={2} paso={0.5}
        frase={(a, v, r, t) => v != null ? <>En {a}, en España, el <b>{nf(v, 2)} %</b> del empleo: puesto {r} de {t}.</> : <>Sin dato de España en {a}.</>} />
      <p className="nota">Eurostat (sprt_emp_sex), con la encuesta de población activa.</p>
    </Card>
  </div>
}

/** «¿Sabías que…?» del deporte, calculado con Wikipedia, Wikidata y Eurostat */
function curiosidades(d: Datos) {
  const ver = d.medallas?.verano ?? [], inv = d.medallas?.invierno ?? []
  const tot = (j: Juegos) => j.oro + j.plata + j.bronce
  const mejor = [...ver].sort((a, b) => tot(b) - tot(a) || b.oro - a.oro)[0]
  const sinOro = ver.filter(j => j.oro === 0).length
  const dep = (d.deportes ?? []).map(x => ({ ...x, t: x.oro + x.plata + x.bronce })).sort((a, b) => b.oro - a.oro || b.t - a.t)
  const es = [...(d.estadios ?? [])].sort((a, b) => b.cap - a.cap), capT = es.reduce((s, x) => s + x.cap, 0)
  const em = d.empleo ? puesto({ años: d.empleo.años, series: d.empleo.series, nombres: d.empleo.nombres }) : null
  const ivT = inv.reduce((s, j) => s + tot(j), 0)
  return [
    mejor && <>Los mejores Juegos de España fueron los de {mejor.sede} {mejor.año}: <b>{tot(mejor)} medallas</b>, {mejor.oro} de oro.</>,
    sinOro > 0 && <>España ha vuelto sin ningún oro de {sinOro} de los {ver.length} Juegos de verano a los que ha ido.</>,
    dep.length > 2 && <>El deporte con más oros es {dep[0].n.toLowerCase()} ({dep[0].oro}); el que más medallas suma, {[...dep].sort((a, b) => b.t - a.t)[0].n.toLowerCase()} ({[...dep].sort((a, b) => b.t - a.t)[0].t}).</>,
    inv.length > 0 && <>En los Juegos de invierno, España suma {ivT} medallas en {inv.length} participaciones.</>,
    es.length > 3 && <>El estadio más grande es el {es[0].n} ({nf(es[0].cap)} plazas). Entre todos los de 5.000 o más caben <b>{nf(capT / 1e6, 1)} millones</b> de personas.</>,
    em && <>El deporte da trabajo al {nf(em.v, 1)} % de los ocupados: puesto {em.puesto} de {em.de} ({em.año}).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/deporte.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'medallas')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Medal size={28} /><p>Cargando…</p></main>
  const v = d.medallas?.verano ?? [], u = v.at(-1)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Deporte</h1>
        <p>Las medallas olímpicas de España en cada Juegos, los estadios y cuánta gente trabaja en el deporte</p>
      </div></header>
      <div className="kpis">
        {v.length > 0 && <div className="kpi"><span className="kpi-l">Medallas olímpicas</span><span className="kpi-v">{v.reduce((a, j) => a + tot(j), 0) + (d.medallas?.invierno ?? []).reduce((a, j) => a + tot(j), 0)}</span><span className="kpi-d">en verano e invierno</span></div>}
        {u && <div className="kpi"><span className="kpi-l">Últimos Juegos de verano</span><span className="kpi-v">{tot(u)}</span><span className="kpi-d">medallas en {u.año}</span></div>}
        {d.estadios?.length ? <div className="kpi"><span className="kpi-l">Estadios</span><span className="kpi-v">{d.estadios.length}</span><span className="kpi-d">de 5.000 plazas o más</span></div> : null}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'medallas' && <Medallas d={d} />}
        {sec === 'estadios' && <Estadios d={d} />}
        {sec === 'empleo' && <Empleo d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Wikipedia · Spain at the Olympics (CC BY-SA 4.0)', u: 'https://en.wikipedia.org/wiki/Spain_at_the_Olympics' },
        { n: 'Wikidata · estadios y aforos (CC0)', u: 'https://www.wikidata.org/' },
        { n: 'Eurostat · empleo en el deporte (sprt_emp_sex)', u: 'https://ec.europa.eu/eurostat/web/sport/database' },
      ]} />
      <p className="src">Datos revisados cada semana. Sin licencias federativas: el Ministerio las publica en un anuario, no como fichero descargable.</p>
    </main>
  )
}
