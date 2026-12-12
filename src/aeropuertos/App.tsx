import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { BotonVisor } from '../comun/BotonVisor'
import { CalendarDays, MapPin, Pause, Play, PlaneTakeoff } from 'lucide-react'
import { Barras, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaPuntos } from '../geo/MapaPuntos'
import { Tablero } from './Tablero'
import { Curiosidades } from '../Curiosidades'

type S = (number | null)[]
type Aer = { c: string; oaci: string; n: string; nombre: string; lon: number | null; lat: number | null; v: S; m: S | null }
type Datos = {
  fecha: string; anual?: { años: string[] }; mensual?: { meses: string[] }; aeropuertos: Aer[]
  europa?: { año: string; lista: { c: string; n: string; v: number }[] }
  rutas?: { año: string; lista: { a: string; b: string; v: number }[] }
  geo?: Record<string, { lon: number; lat: number; n: string | null; ciudad: string | null }>
}
const SECCIONES = [
  { id: 'mapa', nombre: 'Aeropuertos', icon: MapPin },
  { id: 'salidas', nombre: 'Salidas', icon: PlaneTakeoff },
  { id: 'meses', nombre: 'Mes a mes', icon: CalendarDays },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#b8a6ff'
const COL = ['#b8a6ff', '#ffd166', '#ff8fb1', '#7ee0b5', '#f2b880', '#c49bff']
const M = (v: number) => v >= 1e6 ? `${nf(v / 1e6, 1)} M` : nf(v)
const fmtMes = (m: string) => new Date(m + '-15').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Mapa({ d }: { d: Datos }) {
  const años = d.anual?.años ?? []
  const lleno = (i: number) => d.aeropuertos.filter(a => a.v[i] != null).length
  // el último año puede venir a medias: se usa si tiene casi tantos aeropuertos como el anterior
  const fin = años.length > 1 && lleno(años.length - 1) < lleno(años.length - 2) * 0.8 ? años.length - 2 : años.length - 1
  const [k, setK] = useState(fin), [play, setPlay] = useState(false), [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setK(x => { if (x >= fin) { setPlay(false); return fin } return x + 1 }), 700)
    return () => clearInterval(t)
  }, [play, fin])
  const tot = d.aeropuertos.reduce((s, a) => s + (a.v[k] ?? 0), 0)
  const orden = [...d.aeropuertos].filter(a => a.v[k] != null).sort((a, b) => (b.v[k] ?? 0) - (a.v[k] ?? 0))
  const max = Math.max(...d.aeropuertos.flatMap(a => a.v.filter((x): x is number => x != null)))
  const eu = d.europa
  return <div className="graficos">
    <Card t="Los aeropuertos de España" wide lead={<>Pasajeros de cada aeropuerto en {años[k]}: <b>{M(tot)}</b> en total. El que más, {orden[0]?.n} ({M(orden[0]?.v[k] ?? 0)}); entre los cinco primeros suman el {nf(orden.slice(0, 5).reduce((s, a) => s + (a.v[k] ?? 0), 0) / tot * 100, 0)} %. Dale al botón para ver el hundimiento de 2020 y la vuelta.</>}>
      <div className="reproducir">
        <button onClick={() => { if (k >= fin) setK(0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={0} max={fin} value={k} onChange={e => { setPlay(false); setK(+e.target.value) }} aria-label="Año" />
        <output>{años[k]}</output>
      </div>
      <MapaPuntos titulo={`Pasajeros por aeropuerto en ${años[k]}`} sel={sel} onSel={setSel} ciudades={false}
        puntos={d.aeropuertos.filter(a => a.lon != null && a.v[k] != null).map(a => ({ id: a.c, lon: a.lon!, lat: a.lat!, r: 3 + Math.sqrt((a.v[k] ?? 0) / max) * 26, color: ACC, n: a.n, sub: <>{a.nombre} ({a.oaci}) · {nf(a.v[k] ?? 0)} pasajeros en {años[k]}</> }))} />
      <p className="nota">Eurostat, pasajeros transportados (salidas y llegadas), con los datos de AENA. El tamaño del círculo es proporcional a la raíz de los pasajeros para que se vean también los pequeños.</p>
    </Card>
    <Card t="Por número de pasajeros" lead={<>{años[k]}. Toca uno para verlo en el mapa.</>}>
      <Barras titulo={`Pasajeros por aeropuerto en ${años[k]}`} fmt={M} limite={15} items={orden.map(a => ({ id: a.c, nombre: a.n, valor: a.v[k] ?? 0, color: ACC, destacado: a.c === sel, onClick: () => setSel(a.c) }))} />
    </Card>
    {eu && <Card t="Entre los grandes de Europa" lead={<>Los 25 aeropuertos de la UE con más pasajeros en {eu.año}; en color, los españoles.</>}>
      <Barras titulo={`Aeropuertos de la UE con más pasajeros, ${eu.año}`} fmt={M} limite={25} items={eu.lista.filter(a => !/^(TR|UK|CH|NO|IS|RS|ME|MK|AL|BA|XK)_/.test(a.c)).slice(0, 25).map(a => ({ id: a.c, nombre: d.aeropuertos.find(x => x.c === a.c)?.n ?? a.n.replace(/ airport$/i, '').toLowerCase().replace(/(^|[\s/(-])\p{L}/gu, m => m.toUpperCase()), valor: a.v, color: a.c.startsWith('ES_') ? ACC : '#5b7280', destacado: a.c.startsWith('ES_') }))} />
    </Card>}
  </div>
}

function Salidas({ d }: { d: Datos }) {
  const r = d.rutas
  const nombre = (c: string) => d.aeropuertos.find(a => a.c === c)?.n ?? d.geo?.[c.slice(3)]?.ciudad ?? d.geo?.[c.slice(3)]?.n ?? c.slice(3)
  // de cada ruta: el par sale dos veces en Eurostat (una por sentido) y el script ya las ha sumado
  const top = useMemo(() => d.aeropuertos.slice(0, 8), [d])
  const [orig, setOrig] = useState('todos')
  if (!r) return <p className="nota">Sin datos de rutas.</p>
  const lista = r.lista.filter(x => orig === 'todos' || x.a === orig || x.b === orig).slice(0, 14)
  const fila = (x: typeof lista[number]) => { const desde = orig === 'todos' ? x.a : orig, hacia = x.a === desde ? x.b : x.a; return { id: x.a + x.b, destino: nombre(hacia), via: nombre(desde), v: x.v } }
  const nac = r.lista.slice(0, 20).filter(x => x.a.startsWith('ES_') && x.b.startsWith('ES_')).length
  return <div className="graficos">
    <Card t="Las rutas con más pasajeros" wide lead={<>Pasajeros al año entre dos aeropuertos, en {r.año}, sumando los dos sentidos. De las 20 primeras, {nac} son dentro de España. Elige un aeropuerto.</>}>
      <div className="chips"><button className={orig === 'todos' ? 'is-on' : ''} onClick={() => setOrig('todos')}>Todos</button>{top.map(a => <button key={a.c} className={orig === a.c ? 'is-on' : ''} onClick={() => setOrig(a.c)}>{a.n}</button>)}</div>
      <Tablero clave={orig} filas={lista.map(fila)} />
      <p className="nota">Eurostat, tráfico de pasajeros por ruta entre aeropuertos (avia_par_es). Nombres de Wikidata por código OACI.</p>
    </Card>
  </div>
}

function Meses({ d }: { d: Datos }) {
  const ms = d.mensual?.meses ?? []
  const [on, setOn] = useState<string[]>(() => d.aeropuertos.slice(0, 3).map(a => a.c))
  if (!ms.length) return <p className="nota">Sin datos mensuales.</p>
  const conM = d.aeropuertos.filter(a => a.m?.some(x => x != null)).length
  const tot = ms.map((_, i) => { const vs = d.aeropuertos.map(a => a.m?.[i]).filter((x): x is number => x != null); return vs.length >= conM * 0.8 ? vs.reduce((s, x) => s + x, 0) : null })
  const im = tot.reduce<number>((a, v, i) => ((v ?? 0) > (tot[a] ?? 0) ? i : a), 0)
  const flip = (c: string) => setOn(on.includes(c) ? on.filter(x => x !== c) : [...on, c].slice(-6))
  const ticks = ms.map((m, i) => [m, i] as const).filter(([m]) => m.endsWith('-01') && +m.slice(0, 4) % 2 === 0).map(([, i]) => i)
  return <div className="graficos">
    <Card t="El pulso del verano" wide lead={<>Pasajeros de todos los aeropuertos, mes a mes. El récord, {fmtMes(ms[im])}: {M(tot[im] ?? 0)}. En abril de 2020 casi no voló nadie.</>}>
      <LineChart titulo="Pasajeros al mes, todos los aeropuertos" alto={240} yMin={0} fy={M} fx={i => fmtMes(ms[i] ?? '')} fxEje={i => ms[i]?.slice(0, 4) ?? ''} ticksX={ticks} series={[{ id: 't', nombre: 'Total', color: ACC, datos: tot.map((v, i) => [i, v] as [number, number]).filter(x => x[1] != null) }]} />
    </Card>
    <Card t="Aeropuerto a aeropuerto" wide lead="Toca aeropuertos para compararlos (hasta seis). Los de islas y costa tienen picos de verano mucho más altos que Madrid.">
      <div className="chips">{d.aeropuertos.filter(a => a.m?.some(v => v != null)).slice(0, 20).map(a => <button key={a.c} className={on.includes(a.c) ? 'is-on' : ''} onClick={() => flip(a.c)}>{a.n}</button>)}</div>
      <LineChart titulo="Pasajeros al mes por aeropuerto" alto={260} yMin={0} fy={M} fx={i => fmtMes(ms[i] ?? '')} fxEje={i => ms[i]?.slice(0, 4) ?? ''} ticksX={ticks}
        series={on.filter(c => d.aeropuertos.find(x => x.c === c)?.m?.some(v => v != null)).map((c, j) => { const a = d.aeropuertos.find(x => x.c === c)!; return { id: c, nombre: a.n, color: COL[j % COL.length], datos: (a.m ?? []).map((v, i) => [i, v] as [number, number]).filter(x => x[1] != null) } })} />
    </Card>
  </div>
}

/** «¿Sabías que…?» de los aeropuertos, calculado con Eurostat */
function curiosidades(d: Datos) {
  const años = d.anual?.años ?? [], k = años.length - 1
  const ae = d.aeropuertos.map(a => ({ a, v: a.v[k] ?? 0 })).filter(x => x.v > 0).sort((x, y) => y.v - x.v), tot = ae.reduce((s, x) => s + x.v, 0)
  const vmin = (() => { let bi = -1, bv = Infinity; años.forEach((_, i) => { const t = d.aeropuertos.reduce((s, a) => s + (a.v[i] ?? 0), 0); if (t > 0 && t < bv) { bv = t; bi = i } }); return bi >= 0 ? { año: años[bi], v: bv } : null })()
  const eu = d.europa?.lista ?? [], mad = eu.findIndex(x => x.c === 'ES_LEMD')
  const nom = (c: string) => d.aeropuertos.find(a => a.c === c)?.n ?? c
  const r = d.rutas?.lista[0]
  const isla = ae.filter(x => /Palma|Ibiza|Menorca|Tenerife|Gran Canaria|Lanzarote|Fuerteventura|La Palma/i.test(x.a.n)).reduce((s, x) => s + x.v, 0)
  return [
    ae.length > 2 && tot > 0 && <>Madrid y Barcelona mueven el <b>{nf((ae[0].v + ae[1].v) / tot * 100, 0)} %</b> de los pasajeros de los {ae.length} aeropuertos ({años[k]}).</>,
    isla > 0 && tot > 0 && <>Los aeropuertos de las islas (Baleares y Canarias) suman el {nf(isla / tot * 100, 0)} % de todos los pasajeros.</>,
    mad >= 0 && d.europa && <>Barajas es el <b>{mad + 1}.º aeropuerto de Europa</b> por pasajeros ({d.europa.año}); el primero, {(eu[0].n.replace(/ airport$/i, '').split('/').pop() ?? '').toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase())}.</>,
    r && d.rutas && <>La ruta con más pasajeros es {nom(r.a)}–{nom(r.b)}: <b>{nf(r.v / 1e6, 1)} millones</b> en {d.rutas.año}.</>,
    vmin && tot > 0 && <>En {vmin.año} pasaron {nf(vmin.v / 1e6, 0)} millones de pasajeros; en {años[k]}, <b>{nf(tot / 1e6, 0)} millones</b>.</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/aeropuertos.json').then(r => r.json()).then((x: Datos) => (x.aeropuertos?.length ? setD(x) : setErr(true)), () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'mapa')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><PlaneTakeoff size={28} /><p>Cargando…</p></main>
  const años = d.anual?.años ?? [], k = años.length - 1
  const tot = (i: number) => d.aeropuertos.reduce((s, a) => s + (a.v[i] ?? 0), 0)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Aeropuertos</h1>
        <p>Pasajeros de cada aeropuerto año a año y mes a mes, y las rutas con más viajeros</p>
      </div></header>
      <BotonVisor capa="aviones" texto="Ver los aviones en el aire ahora" />
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Pasajeros</span><span className="kpi-v">{M(tot(k))}</span><span className="kpi-d">en {años[k]}, todos los aeropuertos</span></div>
        <div className="kpi"><span className="kpi-l">El primero</span><span className="kpi-v">{d.aeropuertos[0]?.n}</span><span className="kpi-d">{M(d.aeropuertos[0]?.v[k] ?? 0)} pasajeros</span></div>
        <div className="kpi"><span className="kpi-l">Aeropuertos</span><span className="kpi-v">{d.aeropuertos.filter(a => a.v[k]).length}</span><span className="kpi-d">con datos en {años[k]}</span></div>
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'mapa' && <Mapa d={d} />}
        {sec === 'salidas' && <Salidas d={d} />}
        {sec === 'meses' && <Meses d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Eurostat · Transporte aéreo de pasajeros por aeropuerto (avia_paoa) y por ruta (avia_par_es), con datos de AENA', u: 'https://ec.europa.eu/eurostat/web/transport/database' },
        { n: 'Wikidata · nombres y coordenadas de los aeropuertos (CC0)', u: 'https://www.wikidata.org/' },
      ]} />
      <p className="src">Datos revisados cada semana. Eurostat publica con unos meses de retraso.</p>
    </main>
  )
}
