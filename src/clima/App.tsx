import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { CalendarHeart, CloudRain, Flame, Thermometer } from 'lucide-react'
import { Columnas, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaPuntos } from '../geo/MapaPuntos'
import { Rayas, colorAnom } from './Rayas'
import { Curiosidades } from '../Curiosidades'
import { Dia } from './Dia'

type S = (number | null)[]
type Est = { id: string; n: string; lat: number; lon: number; alt: number; desde: number; ref: number | null; t: S; x: S; c35: S; n20: S; p: S }
type Datos = { fecha: string; años: number[]; anomalia: S; c35: S; n20: S; p: S; estaciones: Est[]; diario?: { id: string; n: string; desde: string; hasta: string }[] }
const SECCIONES = [
  { id: 'calor', nombre: 'Cuánto se ha calentado', icon: Thermometer },
  { id: 'extremos', nombre: 'Días de 35 °C y noches tropicales', icon: Flame },
  { id: 'lluvia', nombre: 'Lluvia', icon: CloudRain },
  { id: 'dia', nombre: 'El día que naciste', icon: CalendarHeart },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#ff7a59'
const ult = (s: S): [number, number] | null => { for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const media = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null }
/** Media de una estación entre dos años */
const tramo = (e: Est, k: 't' | 'c35' | 'n20' | 'p', a: number, b: number) => media(e[k].filter((_, i) => e.desde + i >= a && e.desde + i <= b))
const movil = (s: S, w = 10) => s.map((_, i) => i < w - 1 ? null : media(s.slice(i - w + 1, i + 1)))

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Calor({ d }: { d: Datos }) {
  const [sel, setSel] = useState<string | null>(null)
  const ua = ult(d.anomalia)!
  const fin = d.años[ua[0]], dec = fin - 9
  const calent = useMemo(() => d.estaciones.map(e => ({ e, c: (() => { const a = tramo(e, 't', 1961, 1990), b = tramo(e, 't', dec, fin); return a != null && b != null ? b - a : null })() })).filter((x): x is { e: Est; c: number } => x.c != null).sort((a, b) => b.c - a.c), [d, dec, fin])
  const ultimos = d.anomalia.slice(-10).filter((x): x is number => x != null), mas = d.anomalia.map((v, i) => [v, d.años[i]] as const).filter(x => x[0] != null).sort((a, b) => b[0]! - a[0]!).slice(0, 5)
  const s = sel ? d.estaciones.find(e => e.id === sel) : null
  const ss = s ? s.t.map(v => v == null || s.ref == null ? null : Math.round((v - s.ref) * 100) / 100) : null
  return <div className="graficos">
    <Card t="Las rayas del calentamiento" wide lead={<>Cada raya es un año, de {d.años[0]} a {fin}: azul si fue más frío que la media de 1961-1990, rojo si fue más cálido. Media de {d.estaciones.length} observatorios. {fin}: <b>{ua[1] >= 0 ? '+' : '−'}{nf(Math.abs(ua[1]), 1)} °C</b>. Los cinco años más cálidos: {mas.map(x => x[1]).join(', ')}.</>}>
      <Rayas años={d.años} v={d.anomalia} alto={150} titulo={`Diferencia de temperatura de cada año con 1961-1990, de ${d.años[0]} a ${fin}`} />
      <p className="nota">NOAA, GHCN-Daily, con los datos diarios de los observatorios de AEMET. Solo años con al menos 330 días medidos. Media de los últimos diez años: {nf(media(ultimos) ?? 0, 1)} °C más que entonces.</p>
    </Card>
    <Card t="Observatorio a observatorio" wide lead={<>Cuánto más cálidos han sido los diez últimos años ({dec}-{fin}) que 1961-1990. Más en <b>{calent[0]?.e.n}</b> (+{nf(calent[0]?.c ?? 0, 1)} °C) y menos en {calent.at(-1)?.e.n} (+{nf(calent.at(-1)?.c ?? 0, 1)} °C). Toca un punto.</>}>
      <MapaPuntos titulo="Calentamiento de cada observatorio" sel={sel} onSel={setSel} ciudades={false}
        puntos={calent.map(({ e, c }) => ({ id: e.id, lon: e.lon, lat: e.lat, r: 7, color: colorAnom(c, 2), n: e.n, sub: <>+{nf(c, 1)} °C entre 1961-1990 y {dec}-{fin} · {nf(e.alt)} m de altitud · datos desde {e.desde}</> }))} />
      {s && ss && <div className="ra-sel"><h3>{s.n}</h3><Rayas años={s.t.map((_, i) => s.desde + i)} v={ss} alto={70} titulo={`Rayas del calentamiento de ${s.n}`} /></div>}
    </Card>
    <Card t="Todas las rayas" wide lead="Una fila por observatorio, ordenados de más a menos calentamiento. Toca un nombre para verlo en el mapa.">
      <div className="ra-lista">{calent.map(({ e, c }) => <button key={e.id} className={sel === e.id ? 'is-on' : ''} onClick={() => { setSel(e.id); scrollTo({ top: 0, behavior: 'smooth' }) }}>
        <span>{e.n}</span><b>+{nf(c, 1)}</b>
        <Rayas compacta años={d.años} v={d.años.map(a => { const v = e.t[a - e.desde]; return v == null || e.ref == null || a < e.desde ? null : v - e.ref })} alto={16} titulo={`Rayas de ${e.n}`} />
      </button>)}</div>
    </Card>
  </div>
}

function Extremos({ d }: { d: Datos }) {
  const [sel, setSel] = useState<string>(() => [...d.estaciones].sort((a, b) => (tramo(b, 'c35', 2000, 2100) ?? 0) - (tramo(a, 'c35', 2000, 2100) ?? 0))[0]?.id ?? '')
  const s = d.estaciones.find(e => e.id === sel)
  const fin = d.años[ult(d.c35)?.[0] ?? d.años.length - 1]
  const c0 = media(d.c35.filter((_, i) => d.años[i] >= 1961 && d.años[i] <= 1990)), c1 = media(d.c35.filter((_, i) => d.años[i] > fin - 10 && d.años[i] <= fin))
  const n0 = media(d.n20.filter((_, i) => d.años[i] >= 1961 && d.años[i] <= 1990)), n1 = media(d.n20.filter((_, i) => d.años[i] > fin - 10 && d.años[i] <= fin))
  const pts = (s: S, años: number[]) => s.map((v, i) => [años[i], v] as [number, number]).filter(x => x[1] != null)
  return <div className="graficos">
    <Card t="Días de 35 °C o más" lead={<>Media de los observatorios: {nf(c0 ?? 0, 0)} días al año en 1961-1990 y <b>{nf(c1 ?? 0, 0)}</b> en los diez últimos años.</>}>
      <LineChart titulo="Días al año con máxima de 35 °C o más, media de los observatorios" alto={230} yMin={0} fy={v => nf(v, 0)} fx={v => String(v)} series={[{ id: 'a', nombre: 'Cada año', color: '#ffb4a2', datos: pts(d.c35, d.años) }, { id: 'm', nombre: 'Media de 10 años', color: ACC, datos: pts(movil(d.c35), d.años) }]} />
    </Card>
    <Card t="Noches tropicales" lead={<>Noches en las que la mínima no baja de 20 °C: {nf(n0 ?? 0, 0)} al año en 1961-1990 y <b>{nf(n1 ?? 0, 0)}</b> en los diez últimos años, de media.</>}>
      <LineChart titulo="Noches tropicales al año, media de los observatorios" alto={230} yMin={0} fy={v => nf(v, 0)} fx={v => String(v)} series={[{ id: 'a', nombre: 'Cada año', color: '#c49bff', datos: pts(d.n20, d.años) }, { id: 'm', nombre: 'Media de 10 años', color: '#9db8ff', datos: pts(movil(d.n20), d.años) }]} />
    </Card>
    {s && <Card t="En un observatorio" wide lead={<>Elige un observatorio. En {s.n}: {nf(tramo(s, 'c35', 1961, 1990) ?? 0, 0)} días de 35 °C al año en 1961-1990 y {nf(tramo(s, 'c35', fin - 9, fin) ?? 0, 0)} en los diez últimos; {nf(tramo(s, 'n20', 1961, 1990) ?? 0, 0)} noches tropicales entonces y {nf(tramo(s, 'n20', fin - 9, fin) ?? 0, 0)} ahora.</>}>
      <select className="elige-est" value={sel} onChange={e => setSel(e.target.value)}>{[...d.estaciones].sort((a, b) => a.n.localeCompare(b.n)).map(e => <option key={e.id} value={e.id}>{e.n}</option>)}</select>
      <div className="dos-col">
        <Columnas titulo={`Días de 35 °C o más en ${s.n}`} fmt={v => nf(v, 0)} alto={180} cadaX={10} items={s.c35.map((v, i) => ({ x: String(s.desde + i), valor: v ?? 0, color: '#ffb4a2' }))} />
        <Columnas titulo={`Noches tropicales en ${s.n}`} fmt={v => nf(v, 0)} alto={180} cadaX={10} items={s.n20.map((v, i) => ({ x: String(s.desde + i), valor: v ?? 0, color: '#c49bff' }))} />
      </div>
    </Card>}
  </div>
}

function Lluvia({ d }: { d: Datos }) {
  const fin = ult(d.p)?.[0] ?? d.años.length - 1
  const p0 = media(d.p.filter((_, i) => d.años[i] >= 1961 && d.años[i] <= 1990)) ?? 1
  const secos = d.p.map((v, i) => [v, d.años[i]] as const).filter(x => x[0] != null).sort((a, b) => a[0]! - b[0]!).slice(0, 5)
  const lluvia = d.estaciones.map(e => ({ e, v: tramo(e, 'p', 1991, 2020) })).filter((x): x is { e: Est; v: number } => x.v != null).sort((a, b) => b.v - a.v)
  return <div className="graficos">
    <Card t="Años secos y años húmedos" wide lead={<>Lluvia de cada año frente a la media de 1961-1990 ({nf(p0)} mm, media de los observatorios). Los años más secos: {secos.map(x => x[1]).join(', ')}. La lluvia sube y baja mucho de un año a otro: la tendencia es menos clara que la del calor.</>}>
      <Columnas titulo="Lluvia de cada año, media de los observatorios (mm): azul si superó la media de 1961-1990, ocre si no" fmt={v => `${nf(v)} mm`} alto={220} cadaX={10} items={d.p.slice(0, fin + 1).map((v, i) => ({ x: String(d.años[i]), valor: v ?? 0, color: v == null ? 'transparent' : v >= p0 ? '#7cc8ff' : '#f2b880' }))} />
    </Card>
    <Card t="Dónde llueve más" wide lead={<>Lluvia media anual de 1991 a 2020: de {nf(lluvia[0]?.v ?? 0)} mm en {lluvia[0]?.e.n} a {nf(lluvia.at(-1)?.v ?? 0)} mm en {lluvia.at(-1)?.e.n}.</>}>
      <MapaPuntos titulo="Lluvia media anual de cada observatorio" ciudades={false} puntos={lluvia.map(({ e, v }) => ({ id: e.id, lon: e.lon, lat: e.lat, r: 4 + Math.sqrt(v / 100) * 2.2, color: '#7cc8ff', n: e.n, sub: <>{nf(v)} mm al año (1991-2020)</> }))} />
    </Card>
  </div>
}

/** «¿Sabías que…?» del clima, calculado con las series de los observatorios */
function curiosidades(d: Datos) {
  const A = d.años, an = A.map((a, i) => ({ a, v: d.anomalia[i] })).filter((x): x is { a: number; v: number } => x.v != null)
  const top10 = [...an].sort((x, y) => y.v - x.v).slice(0, 10), ultA = an.at(-1)?.a ?? 0
  const recientes = top10.filter(x => x.a > ultA - 15).length
  const entre = (s: S, a0: number, a1: number) => media(A.map((a, i) => a >= a0 && a <= a1 ? s[i] : null))
  const c35v = entre(d.c35, 1961, 1990), c35n = entre(d.c35, ultA - 9, ultA), n20v = entre(d.n20, 1961, 1990), n20n = entre(d.n20, ultA - 9, ultA)
  const lluv = A.map((a, i) => ({ a, v: d.p[i] })).filter((x): x is { a: number; v: number } => x.v != null && x.a >= 1961).sort((x, y) => y.v - x.v)
  const reciente = (e: Est) => media(e.t.slice(-10))
  const est = d.estaciones.map(e => ({ e, t: reciente(e) })).filter((x): x is { e: Est; t: number } => x.t != null).sort((a, b) => b.t - a.t)
  const vieja = [...d.estaciones].sort((a, b) => a.desde - b.desde)[0]
  return [
    top10.length === 10 && <><b>{recientes} de los 10 años</b> más cálidos desde {an[0]?.a} son de los últimos 15. El más cálido de todos: {top10[0].a} (+{nf(top10[0].v, 1)} °C sobre 1961-1990).</>,
    c35v != null && c35n != null && c35v > 0 && <>Cada observatorio pasa de media <b>{nf(c35n, 0)} días al año de 35 °C o más</b> en la última década; en 1961-1990 eran {nf(c35v, 0)}.</>,
    n20v != null && n20n != null && <>Las noches tropicales (la mínima no baja de 20 °C) han pasado de {nf(n20v, 0)} a <b>{nf(n20n, 0)} al año</b> por observatorio.</>,
    lluv.length > 10 && <>El año más lluvioso desde 1961 fue {lluv[0].a} ({nf(lluv[0].v, 0)} l/m² de media) y el más seco, <b>{lluv.at(-1)!.a}</b> ({nf(lluv.at(-1)!.v, 0)} l/m²).</>,
    est.length > 3 && <>El observatorio más cálido es {est[0].e.n} ({nf(est[0].t, 1)} °C de media en los últimos diez años) y el más frío, {est.at(-1)!.e.n} ({nf(est.at(-1)!.t, 1)} °C, a {nf(est.at(-1)!.e.alt)} m).</>,
    vieja && <>La serie más larga es la de {vieja.n}: datos desde <b>{vieja.desde}</b>.</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/clima.json').then(r => r.json()).then((x: Datos) => {
    if (!x.estaciones?.length) return setErr(true)
    // la media nacional empieza cuando hay bastantes observatorios: se recortan los años vacíos del principio
    const i0 = Math.max(0, x.anomalia.findIndex(v => v != null))
    // nombres de la NOAA en mayúsculas: «Moron De La Frontera» → «Morón de la Frontera» no se puede sin tildes, pero sí las minúsculas
    const nombre = (n: string) => n.replace(/\b(De|La|Del|Las|Los|El)\b/g, m => m.toLowerCase()).replace(/^(de|la|el)\b/, m => m[0].toUpperCase() + m.slice(1))
    // si un observatorio no tiene 20 años en 1961-1990, su referencia es la media de los que tenga
    const estaciones = x.estaciones.map(e => ({ ...e, n: nombre(e.n), ref: e.ref ?? (tramo(e, 't', 1961, 1990) != null ? Math.round(tramo(e, 't', 1961, 1990)! * 100) / 100 : null) }))
    setD({ ...x, estaciones, años: x.años.slice(i0), anomalia: x.anomalia.slice(i0), c35: x.c35.slice(i0), n20: x.n20.slice(i0), p: x.p.slice(i0) })
  }, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'calor')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Thermometer size={28} /><p>Cargando…</p></main>
  const ua = ult(d.anomalia), ln = ult(d.n20)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Clima</h1>
        <p>Cuánto se ha calentado cada observatorio desde los años cincuenta, los días de calor extremo, las noches tropicales y la lluvia</p>
      </div></header>
      <div className="kpis">
        {ua && <div className="kpi"><span className="kpi-l">{d.años[ua[0]]} frente a 1961-1990</span><span className="kpi-v">{ua[1] >= 0 ? '+' : '−'}{nf(Math.abs(ua[1]), 1)} °C</span><span className="kpi-d">media de {d.estaciones.length} observatorios</span></div>}
        {ln && <div className="kpi"><span className="kpi-l">Noches tropicales</span><span className="kpi-v">{nf(ln[1], 0)}</span><span className="kpi-d">de media por observatorio en {d.años[ln[0]]}</span></div>}
        <div className="kpi"><span className="kpi-l">Observatorios</span><span className="kpi-v">{d.estaciones.length}</span><span className="kpi-d">con datos desde {Math.min(...d.estaciones.map(e => e.desde))}</span></div>
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'calor' && <Calor d={d} />}
        {sec === 'extremos' && <Extremos d={d} />}
        {sec === 'lluvia' && <Lluvia d={d} />}
        {sec === 'dia' && (d.diario?.length ? <div className="graficos"><Dia estaciones={d.diario} /></div> : <p className="nota">El diario de los observatorios se está preparando.</p>)}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'NOAA · Global Historical Climatology Network Daily (GHCN-Daily), con los datos de los observatorios de AEMET', u: 'https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily' },
      ]} />
      <p className="src">Datos revisados cada semana. Los observatorios de ciudad también recogen el calor de la propia ciudad, que ha crecido a su alrededor.</p>
    </main>
  )
}
