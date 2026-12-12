import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Mountain, Snowflake, Thermometer } from 'lucide-react'
import { Barras, Columnas, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaPuntos } from '../geo/MapaPuntos'
import { Silueta, type Pico } from './Silueta'
import { Curiosidades } from '../Curiosidades'

type Esq = { id: string; n: string; lon: number; lat: number; alt: number | null; nieve: number | null; temp: number | null; semana: number | null; dias: (number | null)[] | null }
type Inv = { id: string; n: string; alt: number; desde: number; dias: number[]; max: number[] }
type Datos = { fecha: string; cumbres?: (Pico & { lon: number; lat: number })[]; esqui?: Esq[]; esquiFechas?: string[]; inviernos?: Inv[] }
const SECCIONES = [
  { id: 'cumbres', nombre: 'Las cumbres', icon: Mountain },
  { id: 'nieve', nombre: 'La nieve de hoy', icon: Snowflake },
  { id: 'inviernos', nombre: 'Inviernos', icon: Thermometer },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#d6ecff'
const dia = (f: string) => new Date(f + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Cumbres({ d }: { d: Datos }) {
  const c = d.cumbres ?? []
  const [min, setMin] = useState(2500), [sel, setSel] = useState<string | null>(null)
  // la más alta de cada sierra (las que no tienen sierra en Wikidata van por su cuenta)
  const picos = useMemo(() => { const m = new Map<string, Pico>(); for (const p of c) { const k = p.sierra ?? p.id; if (!m.has(k)) m.set(k, p) } return [...m.values()].slice(0, 28) }, [c])
  const vis = c.filter(p => p.alt >= min)
  const mil3 = c.filter(p => p.alt >= 3000).length
  return <div className="graficos">
    <Card t="La silueta de España" wide lead={<>La cumbre más alta de cada sierra, a escala desde los 1.500 m. El techo de España es el <b>{c[0]?.n}</b> ({nf(c[0]?.alt ?? 0)} m, en Tenerife); en la península, el {c.find(p => p.lat > 35)?.n} ({nf(c.find(p => p.lat > 35)?.alt ?? 0)} m). Hay {mil3} cumbres de más de 3.000 m anotadas en Wikidata.</>}>
      <Silueta picos={picos} acc={ACC} />
    </Card>
    <Card t="Dónde están" wide lead={<>{nf(vis.length)} cumbres de {nf(min)} m o más. Mueve el listón de altura o toca una.</>}>
      <div className="reproducir"><input type="range" min={2000} max={3400} step={100} value={min} onChange={e => setMin(+e.target.value)} aria-label="Altitud mínima" /><output>{nf(min)} m</output></div>
      <MapaPuntos titulo={`Cumbres de ${min} m o más`} sel={sel} onSel={setSel} ciudades={false} puntos={vis.map(p => ({ id: p.id, lon: p.lon, lat: p.lat, r: 2 + (p.alt - 2000) / 300, color: p.alt >= 3000 ? '#fff' : ACC, n: p.n, forma: 'rombo' as const, sub: <>{nf(p.alt)} m{p.sierra ? ` · ${p.sierra}` : ''}</> }))} />
      <p className="nota">Wikidata (CC0): montañas de España con altitud y coordenadas. Puede faltar alguna cumbre secundaria y alguna altitud puede variar unos metros según la fuente.</p>
    </Card>
  </div>
}

function Nieve({ d }: { d: Datos }) {
  const e = (d.esqui ?? []).filter(x => x.nieve != null)
  const [sel, setSel] = useState<string | null>(null)
  if (!e.length) return <p className="nota">Sin datos de nieve hoy.</p>
  const con = e.filter(x => (x.nieve ?? 0) > 0).sort((a, b) => (b.nieve ?? 0) - (a.nieve ?? 0))
  const sem = [...e].sort((a, b) => (b.semana ?? 0) - (a.semana ?? 0))
  const s = sel ? e.find(x => x.id === sel) : null
  return <div className="graficos">
    <Card t="La nieve de hoy en las estaciones de esquí" wide lead={<>{con.length ? <>Hoy hay nieve en el suelo en <b>{con.length} de {e.length}</b> estaciones; más en {con[0].n} ({nf(con[0].nieve ?? 0)} cm).</> : <>Hoy no hay nieve en el suelo en ninguna de las {e.length} estaciones.</>} {sem[0]?.semana ? <>La que más nieve espera en siete días: {sem[0].n} ({nf(sem[0].semana)} cm).</> : null} Toca una.</>}>
      <MapaPuntos titulo="Nieve en el suelo hoy en las estaciones de esquí" sel={sel} onSel={setSel} ciudades={false} puntos={e.map(x => ({ id: x.id, lon: x.lon, lat: x.lat, r: 4 + Math.sqrt(x.nieve ?? 0) * 1.8, color: (x.nieve ?? 0) > 0 ? '#fff' : '#5b7280', n: x.n, sub: <>{x.alt ? `${nf(x.alt)} m · ` : ''}{nf(x.nieve ?? 0)} cm de nieve · {x.temp != null ? `${nf(x.temp, 1)} °C · ` : ''}{nf(x.semana ?? 0)} cm previstos en 7 días</> }))} />
      {s && s.dias && d.esquiFechas && <div className="prevision"><h3>{s.n}: nieve prevista</h3><div className="pv-dias">{s.dias.map((v, i) => <div key={i} className="pv-d"><i style={{ height: `${Math.min(100, (v ?? 0) * 4)}%` }} /><b>{nf(v ?? 0)}</b><span>{dia(d.esquiFechas![i])}</span></div>)}</div></div>}
      <p className="nota">Open-Meteo: modelo meteorológico a la altitud de cada estación, no el parte oficial de pistas. Estaciones de esquí de Wikidata.</p>
    </Card>
    <Card t="Nieve prevista en siete días" lead="Centímetros de nieve que se esperan en cada estación.">
      <Barras titulo="Nieve prevista en siete días por estación" fmt={x => `${nf(x)} cm`} limite={15} items={sem.filter(x => (x.semana ?? 0) > 0).map(x => ({ id: x.id, nombre: x.n, valor: x.semana ?? 0, color: ACC, destacado: x.id === sel, onClick: () => setSel(x.id) }))} />
    </Card>
  </div>
}

function Inviernos({ d }: { d: Datos }) {
  const iv = d.inviernos ?? []
  const [sel, setSel] = useState(iv[0]?.id ?? '')
  const s = iv.find(x => x.id === sel)
  if (!s) return <p className="nota">Sin datos de inviernos.</p>
  const n = s.dias.length, med = (a: number, b: number) => { const v = s.dias.filter((_, i) => s.desde + i >= a && s.desde + i <= b); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0 }
  const fin = s.desde + n - 1
  return <div className="graficos">
    <Card t="Días con nieve en el suelo, invierno a invierno" wide lead={<>En {s.n} ({nf(s.alt)} m): {nf(med(s.desde, s.desde + 29), 0)} días con nieve al año de media en sus primeros treinta inviernos ({s.desde}-{s.desde + 29}) y {nf(med(fin - 9, fin), 0)} en los diez últimos. Cada invierno se nombra por el año en que acaba.</>}>
      {iv.length > 1 && <div className="chips">{iv.map(x => <button key={x.id} className={sel === x.id ? 'is-on' : ''} onClick={() => setSel(x.id)}>{x.n}</button>)}</div>}
      <Columnas titulo={`Días con nieve en el suelo en ${s.n}`} fmt={v => nf(v, 0)} alto={200} cadaX={10} items={s.dias.map((v, i) => ({ x: String(s.desde + i), valor: v, color: ACC }))} />
      <Columnas titulo={`Espesor máximo de nieve en ${s.n} (cm)`} fmt={v => `${nf(v, 0)} cm`} alto={160} cadaX={10} items={s.max.map((v, i) => ({ x: String(s.desde + i), valor: v, color: '#9db8ff' }))} />
      <p className="nota">NOAA GHCN-Daily, con los datos de AEMET. Algunos observatorios solo apuntan la nieve los días que la hay; un invierno sin ningún registro cuenta como cero.</p>
    </Card>
  </div>
}

/** «¿Sabías que…?» de la montaña, calculado con Wikidata, Open-Meteo y los observatorios */
function curiosidades(d: Datos) {
  const cu = d.cumbres ?? [], pen = cu.filter(c => c.lat > 35.5).sort((a, b) => b.alt - a.alt)[0]
  const tres = cu.filter(c => c.alt >= 3000), pir = tres.filter(c => /Pirineo/i.test(c.sierra ?? '')).length
  const inv = d.inviernos?.find(i => i.dias.length > 20)
  const media = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length
  return [
    pen && <>Sin contar Canarias, el techo de España es el {pen.n} (<b>{nf(pen.alt)} m</b>).</>,
    tres.length > 0 && <>Hay <b>{nf(tres.length)} cumbres de 3.000 m o más</b> en Wikidata{pir ? <>; {nf(pir)} de ellas en los Pirineos</> : null}.</>,
    inv && <>En {inv.n} ({nf(inv.alt)} m) los primeros diez inviernos con datos tuvieron de media {nf(media(inv.dias.slice(0, 10)), 0)} días con nieve en el suelo; los últimos diez, <b>{nf(media(inv.dias.slice(-10)), 0)}</b>.</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/montana.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'cumbres')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Mountain size={28} /><p>Cargando…</p></main>
  const e = (d.esqui ?? []).filter(x => x.nieve != null), con = e.filter(x => (x.nieve ?? 0) > 0).length
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Montaña y nieve</h1>
        <p>Las cumbres de España, la nieve de hoy en las estaciones de esquí y cómo han cambiado los inviernos</p>
      </div></header>
      <div className="kpis">
        {d.cumbres?.[0] && <div className="kpi"><span className="kpi-l">Techo de España</span><span className="kpi-v">{nf(d.cumbres[0].alt)} m</span><span className="kpi-d">{d.cumbres[0].n}</span></div>}
        <div className="kpi"><span className="kpi-l">Cumbres de 2.000 m o más</span><span className="kpi-v">{nf(d.cumbres?.length ?? 0)}</span><span className="kpi-d">en Wikidata</span></div>
        {e.length > 0 && <div className="kpi"><span className="kpi-l">Estaciones con nieve hoy</span><span className="kpi-v">{con} de {e.length}</span><span className="kpi-d">{new Date(d.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'cumbres' && <Cumbres d={d} />}
        {sec === 'nieve' && <Nieve d={d} />}
        {sec === 'inviernos' && <Inviernos d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Wikidata · cumbres y estaciones de esquí (CC0)', u: 'https://www.wikidata.org/' },
        { n: 'Open-Meteo · nieve en el suelo y prevista (CC BY 4.0)', u: 'https://open-meteo.com/' },
        { n: 'NOAA · GHCN-Daily, con los datos de los observatorios de AEMET', u: 'https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily' },
      ]} />
      <p className="src">La nieve se revisa cada día.</p>
    </main>
  )
}
