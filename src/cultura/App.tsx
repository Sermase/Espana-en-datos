import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Building2, Clapperboard, Landmark, Pause, Play, Users } from 'lucide-react'
import { Barras, Columnas, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaPuntos, type Punto } from '../geo/MapaPuntos'
import { Curiosidades } from '../Curiosidades'

type Bien = { id: string; n: string; año: number | null; xy: [number, number] }
type Datos = {
  fecha: string; unesco: Bien[]; museos: [string, string, number, number][]
  participa: { año: string; actividades: { id: string; n: string }[]; edades: { id: string; n: string }[]; v: Record<'ES' | 'EU27_2020', Record<string, Record<string, number | null>>> }
  empleo: { años: string[]; miles: (number | null)[]; pct: (number | null)[]; pctUE: (number | null)[] }
  ciudades: { id: string; n: string; filas: { id: string; n: string; v: number; año: string }[] }[]
}
const SECCIONES = [
  { id: 'patrimonio', nombre: 'Patrimonio y museos', icon: Landmark },
  { id: 'publico', nombre: '¿Vamos al cine?', icon: Clapperboard },
  { id: 'ciudades', nombre: 'Ciudades', icon: Building2 },
  { id: 'empleo', nombre: 'Empleo cultural', icon: Users },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#f78fb3', UE = '#8aa0ab'
const pct = (v: number, d = 1) => `${nf(v, d)} %`
const ICONO: Record<string, string> = { AC521: '🎬', AC522A: '🎭', AC523H: '🏛️', AC525: '🏟️' }

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Patrimonio({ d }: { d: Datos }) {
  const bs = d.unesco, años = bs.map(b => b.año).filter((x): x is number => x != null)
  const a0 = Math.min(...años), a1 = Math.max(...años)
  const [año, setAño] = useState(a1), [play, setPlay] = useState(false), [museos, setMuseos] = useState(false), [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setAño(a => { if (a >= a1) { setPlay(false); return a1 } return a + 1 }), 160)
    return () => clearInterval(t)
  }, [play, a1])
  const vis = bs.filter(b => (b.año ?? a1) <= año)
  const porAño = useMemo(() => { const m = new Map<number, number>(); años.forEach(a => m.set(a, (m.get(a) ?? 0) + 1)); return Array.from({ length: a1 - a0 + 1 }, (_, i) => ({ x: String(a0 + i), valor: m.get(a0 + i) ?? 0 })) }, [años, a0, a1])
  const record = porAño.reduce((a, b) => (b.valor > a.valor ? b : a))
  const puntos: Punto[] = [
    ...(museos ? d.museos.map(([id, n, lon, lat]) => ({ id, n, lon, lat, r: 1.6, color: '#9fd8ff', sub: 'Museo' })) : []),
    ...bs.map(b => ({ id: b.id, n: b.n, lon: b.xy[0], lat: b.xy[1], r: 6, color: ACC, año: b.año ?? a1, forma: 'rombo' as const, sub: b.año ? `Patrimonio de la Humanidad desde ${b.año}` : 'Patrimonio de la Humanidad' })),
  ]
  const cerca = useMemo(() => {
    // Museos a menos de 20 km de cada bien: para la ficha
    if (!sel) return null
    const b = bs.find(x => x.id === sel); if (!b) return null
    const km = (a: [number, number], c: [number, number]) => Math.hypot((a[0] - c[0]) * 111 * Math.cos(a[1] * Math.PI / 180), (a[1] - c[1]) * 111)
    return d.museos.filter(m => km(b.xy, [m[2], m[3]]) < 20).length
  }, [sel, bs, d.museos])
  return <div className="graficos">
    <Card t="Patrimonio de la Humanidad" wide lead={<>España tiene <b>{bs.length}</b> bienes en la lista de la UNESCO. El primero entró en {a0}; el último, en {a1}. Dale al botón y míralos llegar, o enciende los <b>{nf(d.museos.length)}</b> museos.</>}>
      <div className="reproducir">
        <button onClick={() => { if (año >= a1) setAño(a0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={a0} max={a1} value={año} onChange={e => { setPlay(false); setAño(+e.target.value) }} aria-label="Año" />
        <output>{año}</output>
      </div>
      <div className="chips"><button className={museos ? 'is-on' : ''} aria-pressed={museos} onClick={() => setMuseos(m => !m)} style={{ ['--c' as string]: '#9fd8ff' }}><i />Museos</button><button className="is-on" style={{ ['--c' as string]: ACC }} disabled><i />Patrimonio · {vis.length}</button></div>
      <MapaPuntos titulo="Patrimonio de la Humanidad y museos" hasta={año} sel={sel} onSel={setSel} puntos={puntos} />
      {sel && cerca != null && <p className="lead" aria-live="polite">Alrededor de {bs.find(x => x.id === sel)?.n}, en 20 km a la redonda, hay {cerca} museo{cerca === 1 ? '' : 's'}.</p>}
      <p className="nota">Bienes y museos con coordenadas en Wikidata; un bien con varias partes cuenta una vez. Algunos se comparten con Portugal o con otros países europeos.</p>
    </Card>
    <Card t="Cuántos entraron cada año" lead={<>El año con más fue {record.x}, con {record.valor}. Toca una columna para ver el mapa de ese año.</>}>
      <Columnas titulo="Bienes inscritos por año" fmt={v => nf(v)} cadaX={5} items={porAño.map(c => ({ ...c, color: +c.x <= año ? ACC : '#3b4b55', destacado: +c.x === año, onClick: () => { setPlay(false); setAño(+c.x) } }))} />
    </Card>
    <Card t="Los bienes, del más antiguo al más nuevo" lead="Toca uno para encontrarlo en el mapa.">
      <ul className="lista-bienes">{bs.map(b => <li key={b.id}><button className={sel === b.id ? 'is-on' : ''} onClick={() => { setSel(b.id); setAño(a1); scrollTo({ top: 0, behavior: 'smooth' }) }}><span>{b.año ?? '—'}</span>{b.n}</button></li>)}</ul>
    </Card>
  </div>
}

function Publico({ d }: { d: Datos }) {
  const p = d.participa
  const [edad, setEdad] = useState('Y_GE16')
  const filas = p.actividades.map(a => ({ a, es: p.v.ES[a.id]?.[edad] ?? null, ue: p.v.EU27_2020[a.id]?.[edad] ?? null }))
  const cine = filas.find(f => f.a.id === 'AC521')
  const masJ = p.edades.filter(e => e.id !== 'Y_GE16').map(e => ({ e, v: p.v.ES.AC521?.[e.id] ?? 0 })).sort((a, b) => b.v - a.v)
  const n = p.edades.find(e => e.id === edad)?.n ?? ''
  return <div className="graficos">
    <Card t="¿Cuántos fuimos al menos una vez?" wide lead={<>Porcentaje de personas{edad === 'Y_GE16' ? ' de 16 años o más' : ` de ${n.toLowerCase()}`} que fueron al menos una vez en los últimos 12 meses ({p.año}). Al cine, el <b>{pct(cine?.es ?? 0)}</b> en España{cine?.ue != null ? <> y el {pct(cine.ue)} en la UE</> : ''}. Quien más va al cine: {masJ[0].e.n.toLowerCase()} ({pct(masJ[0].v)}). Elige una edad:</>}>
      <div className="chips">{p.edades.map(e => <button key={e.id} className={edad === e.id ? 'is-on' : ''} aria-pressed={edad === e.id} onClick={() => setEdad(e.id)}>{e.n}</button>)}</div>
      <div className="duelo" role="table" aria-label="España frente a la UE">
        <div className="duelo-ley"><span><i style={{ background: ACC }} />España</span><span><i style={{ background: UE }} />UE</span></div>
        {filas.map(f => <div className="duelo-f" key={f.a.id} role="row">
          <span className="duelo-n" role="rowheader"><em aria-hidden>{ICONO[f.a.id]}</em>{f.a.n}</span>
          <span className="duelo-t" role="cell">
            {f.ue != null && <motion.span className="duelo-b ue" initial={{ width: 0 }} animate={{ width: `${f.ue}%` }} transition={{ duration: .6 }} />}
            {f.es != null && <motion.span className="duelo-b es" initial={{ width: 0 }} animate={{ width: `${f.es}%` }} transition={{ duration: .6, delay: .1 }} />}
          </span>
          <span className="duelo-v" role="cell"><b>{f.es != null ? pct(f.es, 0) : '—'}</b><small>{f.ue != null ? pct(f.ue, 0) : ''}</small></span>
        </div>)}
      </div>
      <p className="nota">Eurostat, módulo de participación social y cultural de la encuesta de condiciones de vida ({p.año}). Se pregunta cada seis años.</p>
    </Card>
  </div>
}

function Ciudades({ d }: { d: Datos }) {
  const [i, setI] = useState(0)
  const c = d.ciudades[i]
  const años = c.filas.map(f => +f.año), moda = años.sort((a, b) => años.filter(x => x === b).length - años.filter(x => x === a).length)[0]
  const fmt = c.id === 'CR1003I' ? (v: number) => nf(v, 1) : (v: number) => nf(v)
  return <div className="graficos">
    <Card t="Las ciudades, cara a cara" wide lead={<>{c.n}: lidera <b>{c.filas[0].n}</b> ({fmt(c.filas[0].v)}), seguida de {c.filas[1].n} ({fmt(c.filas[1].v)}). La mayoría de los datos son de {moda}. Elige qué comparar:</>}>
      <div className="chips">{d.ciudades.map((x, j) => <button key={x.id} className={j === i ? 'is-on' : ''} aria-pressed={j === i} onClick={() => setI(j)}>{x.n}</button>)}</div>
      <Barras titulo={c.n} fmt={fmt} limite={15} items={c.filas.map(f => ({ id: f.id, nombre: f.n, sub: f.año, valor: f.v, color: ACC }))} />
      <p className="nota">Auditoría Urbana de Eurostat: el último año que cada ciudad tiene dato (lo pone debajo del nombre). No todas las ciudades responden todos los años.</p>
    </Card>
  </div>
}

function Empleo({ d }: { d: Datos }) {
  const e = d.empleo, n = e.años.length
  const ultEs = e.pct[n - 1], ultUe = e.pctUE[n - 1], miles = e.miles[n - 1]
  const i0 = e.miles.findIndex(x => x != null)
  return <div className="graficos">
    <Card t="Trabajar en la cultura" wide lead={<>En {e.años[n - 1]} trabajaban en la cultura <b>{nf(Math.round((miles ?? 0)))} mil personas</b> en España, el {pct(ultEs ?? 0)} del empleo{ultUe != null ? <>; en la UE, el {pct(ultUe)}</> : ''}. En {e.años[i0]} eran {nf(Math.round(e.miles[i0] ?? 0))} mil.</>}>
      <LineChart titulo="Empleo cultural, porcentaje del empleo total" alto={240} fy={v => pct(v)} fx={v => String(v)} series={[
        { id: 'es', nombre: 'España', color: ACC, datos: e.años.map((a, j) => [+a, e.pct[j]] as [number, number]).filter(x => x[1] != null) },
        { id: 'ue', nombre: 'UE', color: UE, datos: e.años.map((a, j) => [+a, e.pctUE[j]] as [number, number]).filter(x => x[1] != null) },
      ]} />
      <p className="nota">Eurostat: personas que trabajan en una actividad cultural (edición, cine, música, museos, artes…) o en una ocupación cultural en cualquier sector.</p>
    </Card>
  </div>
}

/** «¿Sabías que…?» de la cultura, calculado con Wikidata y Eurostat */
function curiosidades(d: Datos) {
  const un = d.unesco.filter(b => b.año != null).sort((a, b) => a.año! - b.año!)
  const pv = d.participa, es = pv.v.ES, ue = pv.v.EU27_2020
  const cine = es?.AC521, cineUE = ue?.AC521
  const mu = es?.AC523H
  const em = d.empleo, k = em.años.length - 1
  const vi = [...(d.ciudades.find(c => /museo/i.test(c.n))?.filas ?? [])].sort((a, b) => b.v - a.v)[0]
  return [
    un.length > 1 && <>España tiene <b>{d.unesco.length} bienes Patrimonio de la Humanidad</b>. Los primeros, de {un[0].año} ({un.filter(b => b.año === un[0].año).map(b => b.n).slice(0, 3).join(', ')}); el último, {un.at(-1)!.n} ({un.at(-1)!.año}).</>,
    d.museos.length > 0 && <>Wikidata tiene <b>{nf(d.museos.length)} museos</b> en España con su sitio en el mapa.</>,
    cine && cine.Y_GE16 != null && cine['Y16-24'] != null && cine.Y_GE75 != null && <>En {pv.año} fue al cine el {nf(cine.Y_GE16, 0)} % de los mayores de 16{cineUE?.Y_GE16 != null ? <> (en la UE, el {nf(cineUE.Y_GE16, 0)} %)</> : null}: el <b>{nf(cine['Y16-24'], 0)} %</b> de los jóvenes y el {nf(cine.Y_GE75, 0)} % de los mayores de 75.</>,
    mu && mu.Y_GE16 != null && <>Visitó algún monumento o museo el {nf(mu.Y_GE16, 0)} % de la población.</>,
    em.miles[k] != null && em.pct[k] != null && <>La cultura da trabajo a <b>{nf(em.miles[k]!)} mil personas</b>, el {nf(em.pct[k]!, 1)} % del empleo{em.pctUE[k] != null ? <> (en la UE, el {nf(em.pctUE[k]!, 1)} %)</> : null}.</>,
    vi && <>La ciudad con más visitantes de museos en los datos urbanos de Eurostat es {vi.n}: {nf(vi.v / 1e6, 1)} millones ({vi.año}).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/cultura.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'patrimonio')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Landmark size={28} /><p>Cargando…</p></main>
  const n = d.empleo.años.length, cine = d.participa.v.ES.AC521?.Y_GE16
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Cultura</h1>
        <p>Patrimonio, museos, cine, ciudades y empleo cultural</p>
      </div></header>
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Patrimonio de la Humanidad</span><span className="kpi-v">{d.unesco.length}</span><span className="kpi-d">bienes en la lista de la UNESCO</span></div>
        <div className="kpi"><span className="kpi-l">Museos en el mapa</span><span className="kpi-v">{nf(d.museos.length)}</span><span className="kpi-d">con coordenadas en Wikidata</span></div>
        <div className="kpi"><span className="kpi-l">Fueron al cine</span><span className="kpi-v">{cine != null ? pct(cine, 0) : '—'}</span><span className="kpi-d">al menos una vez en un año ({d.participa.año})</span></div>
        <div className="kpi"><span className="kpi-l">Empleo cultural</span><span className="kpi-v">{nf(Math.round(d.empleo.miles[n - 1] ?? 0))} mil</span><span className="kpi-d">personas en {d.empleo.años[n - 1]}</span></div>
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'patrimonio' && <Patrimonio d={d} />}
        {sec === 'publico' && <Publico d={d} />}
        {sec === 'ciudades' && <Ciudades d={d} />}
        {sec === 'empleo' && <Empleo d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Wikidata · Patrimonio de la Humanidad y museos de España (CC0)', u: 'https://www.wikidata.org/' },
        { n: 'Eurostat · ilc_scp03, cult_emp_sex, urb_ctour (Auditoría Urbana)', u: 'https://ec.europa.eu/eurostat/web/culture/database' },
      ]} />
      <p className="src">Datos revisados cada semana. Carreteras de fondo: Natural Earth (dominio público).</p>
    </main>
  )
}
