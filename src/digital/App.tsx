import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Bot, Cpu, ShoppingCart, Wifi } from 'lucide-react'
import { Barras, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { Calor, Edades } from './Edades'

type S = (number | null)[]
type Pais = { g: string; n: string; v: number }
type Personas = { años: string[]; es: S; ue: S; edad: Record<string, S>; paises: Pais[] }
type Emp = { indic: string; años: string[]; es: S; ue: S; paises: Pais[]; porTam: Record<string, number | null> }
type Datos = {
  fecha: string; uso?: Personas; nunca?: Personas; compras?: Personas; competencias?: Personas
  actividades?: { id: string; n: string; año: string; es: number | null; ue: number | null; edad: Record<string, number | null> }[]
  hogares?: { años: string[]; es: S; ue: S }; ia?: Emp; venden?: Emp
}
const SECCIONES = [
  { id: 'uso', nombre: 'Quién está conectado', icon: Wifi },
  { id: 'que', nombre: 'Qué hacemos', icon: Cpu },
  { id: 'compras', nombre: 'Compras y destrezas', icon: ShoppingCart },
  { id: 'empresas', nombre: 'Empresas e IA', icon: Bot },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#7ff0e0'
const ult = (s: S | undefined): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const pts = (años: string[], s: S) => años.map((a, i) => [+a, s[i]] as [number, number]).filter(x => x[1] != null)
const TAM: Record<string, string> = { GE10_LT50: 'Pequeñas (10-49)', GE50_LT250: 'Medianas (50-249)', GE250: 'Grandes (250 o más)' }

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}
/** Países en el formato del listón (un solo año: el último) */
const comoListon = (año: string, ps: Pais[]) => ({ años: [año], series: Object.fromEntries(ps.map(p => [p.g, [p.v]])), nombres: Object.fromEntries(ps.map(p => [p.g, p.n])) })

function EspUE({ t, d, lead, titulo }: { t: string; d: { años: string[]; es: S; ue: S }; lead: ReactNode; titulo: string }) {
  return <Card t={t} lead={lead}>
    <LineChart titulo={titulo} alto={210} fy={v => `${nf(v, 0)} %`} fx={v => String(v)} yMin={0} series={[{ id: 'es', nombre: 'España', color: ACC, datos: pts(d.años, d.es) }, { id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(d.años, d.ue) }]} />
  </Card>
}

function Uso({ d }: { d: Datos }) {
  const u = d.uso, nu = d.nunca, h = d.hogares
  if (!u) return <p className="nota">Sin datos.</p>
  const ue = ult(u.es)!, k = u.años.length - 1
  const L = comoListon(u.años[k], u.paises)
  const n1 = ult(nu?.es), n0 = nu ? nu.es.findIndex(v => v != null) : -1
  return <div className="graficos">
    <Card t="Cien personas de cada edad" wide lead={<>Cuántas usaron internet en los últimos tres meses. Dale al botón para ver cómo se ha ido conectando cada generación desde {u.años[0]}.</>}>
      <Edades años={u.años} edad={u.edad} acc={ACC} verbo="usaron internet" />
      <p className="nota">Eurostat, encuesta de uso de TIC en los hogares (en España la hace el INE). Personas de 16 a 74 años.</p>
    </Card>
    <Card t="España en Europa" lead={<>El {nf(ue[1], 0)} % de las personas de 16 a 74 años usó internet en {u.años[ue[0]]}. Toca un país.</>}>
      <Liston {...L} acc={ACC} titulo="Personas que usaron internet en los últimos tres meses" dec={0} paso={10} frase={(a, v, r, t) => v != null ? <>España, con el <b>{nf(v, 0)} %</b>, es la {r}.ª de {t} países en {a}.</> : <>Sin dato de España.</>} />
    </Card>
    {nu && n1 && <EspUE t="Quien nunca lo ha usado" d={nu} titulo="Personas que nunca han usado internet" lead={<>En {nu.años[n0]} el {nf(nu.es[n0] ?? 0, 0)} % nunca había usado internet; en {nu.años[n1[0]]}, el {nf(n1[1], 1)} %. Entre quienes tienen de 65 a 74 años: {nf(ult(nu.edad['65-74'])?.[1] ?? 0, 0)} %.</>} />}
    {h && <EspUE t="Hogares conectados" d={h} titulo="Hogares con acceso a internet" lead={<>El {nf(ult(h.es)?.[1] ?? 0, 0)} % de los hogares tiene internet en {h.años[ult(h.es)?.[0] ?? 0]}.</>} />}
  </div>
}

function Que({ d }: { d: Datos }) {
  const a = d.actividades
  if (!a?.length) return <p className="nota">Sin datos.</p>
  const edades = Object.keys(a[0].edad)
  const top = [...a].sort((x, y) => (y.es ?? 0) - (x.es ?? 0))
  const brecha = [...a].filter(x => x.edad['16-24'] != null && x.edad['65-74'] != null).sort((x, y) => (y.edad['16-24']! - y.edad['65-74']!) - (x.edad['16-24']! - x.edad['65-74']!))[0]
  return <div className="graficos">
    <Card t="Qué hacemos en internet, según la edad" wide lead={<>Porcentaje de personas que hicieron cada cosa en los últimos tres meses ({a[0].año}). Lo más común: <b>{top[0].n.toLowerCase()}</b> ({nf(top[0].es ?? 0, 0)} %). La mayor diferencia entre jóvenes y mayores está en {brecha?.n.toLowerCase()}. Toca una fila para compararla con Europa.</>}>
      <Calor filas={a} edades={edades} acc={ACC} />
      <p className="nota">Eurostat. Cada actividad se pregunta en años distintos; se muestra el último disponible de cada una.</p>
    </Card>
  </div>
}

function Compras({ d }: { d: Datos }) {
  const c = d.compras, k = d.competencias
  return <div className="graficos">
    {c && <Card t="Quién compra por internet" wide lead={<>Personas que compraron algo por internet en el último año. Dale al botón.</>}>
      <Edades años={c.años} edad={c.edad} acc={ACC} verbo="compraron por internet" />
    </Card>}
    {c && <EspUE t="Compras, España y UE" d={c} titulo="Personas que compraron por internet en el último año" lead={<>{nf(ult(c.es)?.[1] ?? 0, 0)} % en España, {nf(ult(c.ue)?.[1] ?? 0, 0)} % en la UE.</>} />}
    {k && (() => { const L = comoListon(k.años.at(-1)!, k.paises); return <Card t="Competencias digitales" lead={<>Personas con competencias digitales al menos básicas: saber buscar y contrastar información, comunicarse, crear contenidos, protegerse y resolver problemas.</>}>
      <Liston {...L} acc={ACC} meta={80} metaTxt="meta europea para 2030: 80 %" titulo="Personas con competencias digitales al menos básicas" dec={0} paso={20} frase={(a, v, r, t) => v != null ? <>España: <b>{nf(v, 0)} %</b> en {a}, puesto {r} de {t}.</> : null} />
    </Card> })()}
  </div>
}

function Empresas({ d }: { d: Datos }) {
  const ia = d.ia, v = d.venden
  return <div className="graficos">
    {ia && (() => { const u = ult(ia.es), L = comoListon(ia.años.at(-1)!, ia.paises); return <>
      <Card t="Empresas que usan inteligencia artificial" wide lead={<>Empresas de 10 o más empleados que usan al menos una tecnología de inteligencia artificial: en España, el <b>{nf(u?.[1] ?? 0, 1)} %</b> en {ia.años[u?.[0] ?? 0]}. Toca un país.</>}>
        <Liston {...L} acc={ACC} titulo="Empresas que usan inteligencia artificial" dec={1} paso={10} frase={(a, val, r, t) => val != null ? <>Puesto {r} de {t} en {a}.</> : null} />
      </Card>
      <EspUE t="Cómo crece" d={ia} titulo="Empresas que usan IA" lead={<>Se pregunta desde {ia.años[0]}. UE: {nf(ult(ia.ue)?.[1] ?? 0, 1)} %.</>} />
      {Object.values(ia.porTam).some(x => x != null) && <Card t="Según el tamaño" lead="Cuanto más grande la empresa, más usa la IA.">
        <Barras titulo="Empresas que usan IA por tamaño" fmt={x => `${nf(x, 1)} %`} items={Object.entries(ia.porTam).filter((x): x is [string, number] => x[1] != null).map(([t, x]) => ({ id: t, nombre: TAM[t] ?? t, valor: x, color: ACC }))} />
      </Card>}
    </> })()}
    {v && <EspUE t="Empresas que venden por internet" d={v} titulo="Empresas que venden por internet" lead={<>{nf(ult(v.es)?.[1] ?? 0, 0)} % de las empresas de 10 o más empleados en España; {nf(ult(v.ue)?.[1] ?? 0, 0)} % en la UE.</>} />}
  </div>
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/digital.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'uso')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Cpu size={28} /><p>Cargando…</p></main>
  const uso = ult(d.uso?.es), ia = ult(d.ia?.es), com = ult(d.compras?.es), may = ult(d.uso?.edad['65-74'])
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Tecnología</h1>
        <p>Quién usa internet y para qué, cuánto compramos en línea y cuántas empresas usan inteligencia artificial</p>
      </div></header>
      <div className="kpis">
        {uso && <div className="kpi"><span className="kpi-l">Usan internet</span><span className="kpi-v">{nf(uso[1], 0)} %</span><span className="kpi-d">de 16 a 74 años, {d.uso!.años[uso[0]]}</span></div>}
        {may && <div className="kpi"><span className="kpi-l">De 65 a 74 años</span><span className="kpi-v">{nf(may[1], 0)} %</span><span className="kpi-d">usan internet</span></div>}
        {com && <div className="kpi"><span className="kpi-l">Compran en línea</span><span className="kpi-v">{nf(com[1], 0)} %</span><span className="kpi-d">en el último año</span></div>}
        {ia && <div className="kpi"><span className="kpi-l">Empresas con IA</span><span className="kpi-v">{nf(ia[1], 1)} %</span><span className="kpi-d">de 10 o más empleados, {d.ia!.años[ia[0]]}</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'uso' && <Uso d={d} />}
        {sec === 'que' && <Que d={d} />}
        {sec === 'compras' && <Compras d={d} />}
        {sec === 'empresas' && <Empresas d={d} />}
      </motion.div>
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Eurostat · Uso de TIC en hogares y personas: isoc_ci_ifp_iu, isoc_ci_ac_i, isoc_ec_ib20, isoc_sk_dskl_i21, isoc_ci_in_h', u: 'https://ec.europa.eu/eurostat/web/digital-economy-and-society/database' },
        { n: 'Eurostat · Uso de TIC en empresas: isoc_eb_ai (inteligencia artificial), isoc_ec_esels (ventas por internet)', u: 'https://ec.europa.eu/eurostat/web/digital-economy-and-society/database' },
      ]} />
      <p className="src">Datos revisados cada semana. Las cifras de España vienen de las encuestas TIC del INE.</p>
    </main>
  )
}
