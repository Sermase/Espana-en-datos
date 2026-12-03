import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Activity, Factory, Layers, MapPin } from 'lucide-react'
import { Barras, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaProvincias } from '../geo/MapaProvincias'
import { Gofre } from '../comun/Gofre'
import { Latido } from './Latido'

type Datos = {
  fecha: string; total: [number, number][]; provincias: Record<string, [number, number][]>
  tamaño: { año: number; estratos: { n: string; v: number; ant: number | null }[] }
  sinAsalariados: Record<string, number | null>
  sociedades: { meses: string[]; creadas: (number | null)[]; disueltas: (number | null)[] }
  creadasProv: Record<string, number>
  sectores: { n: string; v: number }[]
  ipi: { meses: string[]; series: { n: string; v: (number | null)[] }[] }
  quiebras: { trimestres: string[]; altas: (number | null)[]; quiebras: (number | null)[] }
}
const SECCIONES = [
  { id: 'latido', nombre: 'Nacen y cierran', icon: Activity },
  { id: 'tamano', nombre: 'Cuántas y de qué tamaño', icon: Layers },
  { id: 'provincias', nombre: 'Por provincia', icon: MapPin },
  { id: 'industria', nombre: 'Industria', icon: Factory },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#9fb3c8', NACE = '#7ee0b5', CIERRA = '#ff9f6e'
const pct = (v: number, d = 1) => `${nf(v, d)} %`
const fmtMes = (m: string) => new Date(m + '-15').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })
const suma = (a: (number | null)[]) => a.reduce<number>((t, v) => t + (v ?? 0), 0)

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Nacen({ d }: { d: Datos }) {
  const s = d.sociedades, n = s.meses.length
  const RANGOS = [{ id: 'todo', n: 'Desde 1995', m: n }, { id: '10', n: '10 años', m: 120 }, { id: '3', n: '3 años', m: 36 }]
  const [r, setR] = useState('todo')
  const m = RANGOS.find(x => x.id === r)!.m, i0 = Math.max(0, n - m)
  const c12 = suma(s.creadas.slice(-12)), d12 = suma(s.disueltas.slice(-12)), c12a = suma(s.creadas.slice(-24, -12))
  const porAño = new Map<string, number>(); s.meses.forEach((x, i) => porAño.set(x.slice(0, 4), (porAño.get(x.slice(0, 4)) ?? 0) + (s.creadas[i] ?? 0)))
  const completos = [...porAño.entries()].filter(([a]) => s.meses.filter(x => x.startsWith(a)).length === 12)
  const mejor = completos.reduce((a, b) => (b[1] > a[1] ? b : a)), peor = completos.reduce((a, b) => (b[1] < a[1] ? b : a))
  const recordD = s.disueltas.reduce<number>((a, v, i) => ((v ?? 0) > (s.disueltas[a] ?? 0) ? i : a), 0)
  return <div className="graficos">
    <Card t="El latido de las empresas" wide lead={<>Cada mes, en verde las sociedades mercantiles que se crean y en naranja las que se disuelven. En los últimos doce meses se crearon <b>{nf(c12)}</b> ({c12 >= c12a ? `un ${pct((c12 / c12a - 1) * 100)} más` : `un ${pct((1 - c12 / c12a) * 100)} menos`} que el año anterior) y se disolvieron {nf(d12)}: por cada sociedad que cierra nacen {nf(c12 / d12, 1)}. Pasa el dedo por el gráfico.</>}>
      <div className="chips">{RANGOS.map(x => <button key={x.id} className={r === x.id ? 'is-on' : ''} aria-pressed={r === x.id} onClick={() => setR(x.id)}>{x.n}</button>)}</div>
      <Latido key={r} meses={s.meses.slice(i0)} arriba={s.creadas.slice(i0)} abajo={s.disueltas.slice(i0)} cA={NACE} cB={CIERRA} />
      <p className="nota">El año con más sociedades nuevas fue {mejor[0]} ({nf(mejor[1])}); el que menos, {peor[0]} ({nf(peor[1])}). El mes con más disoluciones: {fmtMes(s.meses[recordD])} ({nf(s.disueltas[recordD] ?? 0)}). Datos del Registro Mercantil recogidos por el INE; diciembre suele concentrar disoluciones por el cierre del ejercicio.</p>
    </Card>
    <Card t="Dónde nacen más" lead={<>Saldo de sociedades (creadas menos disueltas) en los últimos doce meses, por actividad. Encabeza {d.sectores[0].n.toLowerCase()}, con {nf(d.sectores[0].v)}.</>}>
      <Barras titulo="Saldo neto de sociedades por actividad, últimos doce meses" fmt={v => nf(v)} limite={11} items={d.sectores.map(x => ({ id: x.n, nombre: x.n.replace('; reparación de vehículos de motor y motocicletas', ''), valor: x.v, color: x.v >= 0 ? NACE : CIERRA }))} />
    </Card>
    <Card t="Altas y quiebras" lead={(() => { const q = d.quiebras, k = q.trimestres.length - 1; return <>Índices de Eurostat (2021 = 100), corregidos de estacionalidad. En {q.trimestres[k].replace('-Q', ', trimestre ')}, las altas de empresas están en {nf(q.altas[k] ?? 0, 0)} y las declaraciones de quiebra en <b>{nf(q.quiebras[k] ?? 0, 0)}</b>.</> })()}>
      <LineChart titulo="Altas de empresas y declaraciones de quiebra (2021 = 100)" alto={220} fy={v => nf(v, 0)} fx={v => d.quiebras.trimestres[v]?.replace('-Q', ' T') ?? ''} fxEje={v => d.quiebras.trimestres[v]?.slice(0, 4) ?? ''} ticksX={d.quiebras.trimestres.map((_, i) => i).filter(i => i % 8 === 0)} series={[
        { id: 'a', nombre: 'Altas', color: NACE, datos: d.quiebras.altas.map((v, i) => [i, v] as [number, number]).filter(x => x[1] != null) },
        { id: 'q', nombre: 'Quiebras', color: CIERRA, datos: d.quiebras.quiebras.map((v, i) => [i, v] as [number, number]).filter(x => x[1] != null) },
      ]} />
    </Card>
  </div>
}

function Tamano({ d }: { d: Datos }) {
  const t = d.tamaño, tot = d.total.at(-1)![1]
  const E = t.estratos, v = (re: RegExp) => E.filter(e => re.test(e.n)).reduce((a, e) => a + e.v, 0)
  const resto = tot - E.reduce((a, e) => a + e.v, 0)
  const grupos = [
    { id: '0', n: 'Sin asalariados', v: v(/^Sin/), color: '#9fb3c8' },
    { id: '1', n: '1 o 2 asalariados', v: v(/^De 1 a 2/), color: '#3987e5' },
    { id: '3', n: 'De 3 a 9', v: v(/^De (3 a 5|6 a 9)/), color: '#199e70' },
    { id: '10', n: 'De 10 a 49', v: v(/^De (10 a 19|20 a 49)/), color: '#c98500' },
    { id: '50', n: '50 o más', v: v(/^De (50|100|1000|5000)/) + Math.max(0, resto), color: '#d55181' },
  ]
  const [sel, setSel] = useState<string | null>(null)
  const g = grupos.find(x => x.id === sel)
  const grandes = v(/^De (1000|5000)/), gigantes = v(/^De 5000/)
  const sin = E.find(e => /^Sin/.test(e.n))!
  const tt = d.total, i0 = tt[0]
  return <div className="graficos">
    <Card t="Si España fuera cien empresas" wide lead={<>Hay <b>{nf(tot)}</b> empresas ({t.año}). {nf(Math.round(sin.v / tot * 100))} de cada cien no tienen ningún asalariado: son autónomos o sociedades sin empleados. Solo {nf(grandes)} tienen mil asalariados o más; de ellas, {nf(gigantes)} pasan de cinco mil. Toca un color.</>}>
      <div className="gofre-fila">
        <Gofre titulo="Empresas por número de asalariados" partes={grupos} sel={sel} onSel={setSel} />
        <div>
          <div className="chips col">{grupos.map(x => <button key={x.id} className={sel === x.id ? 'is-on' : ''} aria-pressed={sel === x.id} onClick={() => setSel(sel === x.id ? null : x.id)} style={{ ['--c' as string]: x.color }}><i />{x.n}<b>{pct(x.v / tot * 100)}</b></button>)}</div>
          <p className="lead" aria-live="polite">{g ? <><b>{nf(g.v)}</b> empresas: {g.n.toLowerCase()}.</> : 'Cada casilla, un 1 % de las empresas.'}</p>
        </div>
      </div>
    </Card>
    <Card t="Por tamaño, una a una" lead="Número de empresas en cada tramo de asalariados, y cuánto ha cambiado en un año.">
      <Barras titulo="Empresas por número de asalariados" fmt={x => nf(x)} limite={12} items={E.map(e => ({ id: e.n, nombre: e.n.replace(' asalariados', ''), sub: e.ant ? `${e.v >= e.ant ? '+' : '−'}${pct(Math.abs(e.v / e.ant - 1) * 100)} en un año` : undefined, valor: e.v, color: ACC }))} />
    </Card>
    <Card t="Cuántas empresas hay" lead={<>De {nf(i0[1])} en {i0[0]} a {nf(tot)} en {tt.at(-1)![0]}. El máximo anterior, {(() => { const m = tt.slice(0, -1).reduce((a, b) => (b[1] > a[1] ? b : a)); return <>{nf(m[1])} en {m[0]}</> })()}.</>}>
      <LineChart titulo="Empresas activas" alto={220} fy={x => `${nf(x / 1e6, 2)} M`} fx={x => String(x)} series={[{ id: 'e', nombre: 'Empresas', color: ACC, datos: tt.map(([a, x]) => [a, x] as [number, number]) }]} />
    </Card>
  </div>
}

function Provincias({ d }: { d: Datos }) {
  const VAR = [
    { id: 'crecen', n: 'Cuánto crecen', f: (c: string) => { const p = d.provincias[c]; return p && p.length === 2 ? (p[1][1] / p[0][1] - 1) * 100 : null }, fmt: (v: number) => `${v >= 0 ? '+' : ''}${pct(v)}`, txt: 'Variación del número de empresas en un año' },
    { id: 'nuevas', n: 'Sociedades nuevas', f: (c: string) => { const p = d.provincias[c]; return p && d.creadasProv[c] != null ? d.creadasProv[c] / p.at(-1)![1] * 1000 : null }, fmt: (v: number) => nf(v, 1), txt: 'Sociedades creadas en un año por cada mil empresas' },
    { id: 'sin', n: 'Sin asalariados', f: (c: string) => d.sinAsalariados[c] ?? null, fmt: (v: number) => pct(v), txt: 'Parte de empresas sin ningún asalariado' },
  ]
  const [k, setK] = useState('crecen'), [sel, setSel] = useState<string | null>(null)
  const x = VAR.find(v => v.id === k)!
  const cods = Object.keys(d.provincias)
  const vals = cods.map(c => [c, x.f(c)] as const).filter((p): p is readonly [string, number] => p[1] != null).sort((a, b) => b[1] - a[1])
  return <div className="graficos">
    <Card t="El mapa de las empresas" wide lead={<>{x.txt}. Toca una provincia. {vals.length > 1 && <>La más alta llega a {x.fmt(vals[0][1])} y la más baja se queda en {x.fmt(vals[vals.length - 1][1])}.</>}</>}>
      <div className="chips">{VAR.map(v => <button key={v.id} className={k === v.id ? 'is-on' : ''} aria-pressed={k === v.id} onClick={() => setK(v.id)}>{v.n}</button>)}</div>
      <MapaProvincias titulo={x.txt} valor={c => x.f(c)} fmt={x.fmt} color={ACC} divergente={k === 'crecen' ? [CIERRA, NACE] : undefined} sel={sel} onSel={setSel} />
      <p className="nota">Directorio Central de Empresas (INE) a 1 de enero; sociedades nuevas: Registro Mercantil, últimos doce meses.</p>
    </Card>
  </div>
}

function Industria({ d }: { d: Datos }) {
  const ip = d.ipi, n = ip.meses.length
  const COL = ['#e6f6fb', '#3987e5', '#7ab8ff', '#1f5fae', '#199e70', '#c98500', '#d55181']
  const [on, setOn] = useState<Set<string>>(new Set(['Total industria']))
  const [r, setR] = useState(n)
  const i0 = Math.max(0, n - r)
  const tot = ip.series.find(s => s.n === 'Total industria')!
  const ult = tot.v[n - 1] ?? 0, hace = tot.v[n - 13] ?? 0
  const max = tot.v.reduce<number>((a, v, i) => ((v ?? 0) > (tot.v[a] ?? 0) ? i : a), 0)
  const flip = (id: string) => { const s = new Set(on); s.has(id) ? s.delete(id) : s.add(id); if (s.size) setOn(s) }
  const año0 = +ip.meses[i0].slice(0, 4)
  return <div className="graficos">
    <Card t="Lo que fabrica la industria" wide lead={<>Índice de producción industrial (2021 = 100), corregido de calendario y estacionalidad. En {fmtMes(ip.meses[n - 1])}, <b>{nf(ult, 1)}</b>: {ult >= hace ? `un ${pct((ult / hace - 1) * 100)} más` : `un ${pct((1 - ult / hace) * 100)} menos`} que un año antes. El máximo fue en {fmtMes(ip.meses[max])} ({nf(tot.v[max] ?? 0, 1)}). Elige qué ver:</>}>
      <div className="chips">{[{ n: 'Desde 1992', m: n }, { n: '10 años', m: 120 }, { n: '3 años', m: 36 }].map(x => <button key={x.n} className={r === x.m ? 'is-on' : ''} onClick={() => setR(x.m)}>{x.n}</button>)}</div>
      <div className="chips">{ip.series.map((s, j) => <button key={s.n} className={on.has(s.n) ? 'is-on' : ''} aria-pressed={on.has(s.n)} onClick={() => flip(s.n)} style={{ ['--c' as string]: COL[j] }}><i />{s.n}</button>)}</div>
      <LineChart titulo="Índice de producción industrial" alto={280} fy={v => nf(v, 0)} fx={v => fmtMes(ip.meses[v] ?? '')} fxEje={v => ip.meses[v]?.slice(0, 4) ?? ''}
        ticksX={ip.meses.map((m, i) => [m, i] as const).filter(([m, i]) => i >= i0 && m.endsWith('-01') && (+m.slice(0, 4) - año0) % (r > 200 ? 5 : r > 60 ? 2 : 1) === 0).map(([, i]) => i)}
        series={ip.series.map((s, j) => ({ s, j })).filter(x => on.has(x.s.n)).map(({ s, j }) => ({ id: s.n, nombre: s.n, color: COL[j], datos: s.v.map((v, i) => [i, v] as [number, number]).filter(x => x[0] >= i0 && x[1] != null) }))} />
      <p className="nota">INE. «Bienes de equipo» son máquinas y vehículos para producir; «intermedios», materiales que usan otras industrias.</p>
    </Card>
  </div>
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/empresas.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'latido')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Factory size={28} /><p>Cargando…</p></main>
  const s = d.sociedades, ip = d.ipi.series.find(x => x.n === 'Total industria'), n = d.ipi.meses.length
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Empresas e industria</h1>
        <p>Cuántas hay, cuántas nacen y cierran, de qué tamaño son y lo que fabricamos</p>
      </div></header>
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Empresas</span><span className="kpi-v">{nf(d.total.at(-1)![1] / 1e6, 2)} M</span><span className="kpi-d">a 1 de enero de {d.total.at(-1)![0]}</span></div>
        <div className="kpi"><span className="kpi-l">Sociedades nuevas</span><span className="kpi-v">{nf(suma(s.creadas.slice(-12)))}</span><span className="kpi-d">en los doce meses hasta {fmtMes(s.meses.at(-1)!)}</span></div>
        <div className="kpi"><span className="kpi-l">Disueltas</span><span className="kpi-v">{nf(suma(s.disueltas.slice(-12)))}</span><span className="kpi-d">en el mismo periodo</span></div>
        {ip && <div className="kpi"><span className="kpi-l">Producción industrial</span><span className="kpi-v">{nf(ip.v[n - 1] ?? 0, 1)}</span><span className="kpi-d">índice 2021 = 100, {fmtMes(d.ipi.meses[n - 1])}</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'latido' && <Nacen d={d} />}
        {sec === 'tamano' && <Tamano d={d} />}
        {sec === 'provincias' && <Provincias d={d} />}
        {sec === 'industria' && <Industria d={d} />}
      </motion.div>
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'INE · Directorio Central de Empresas (DIRCE), tablas 302 y 39374', u: 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736160707' },
        { n: 'INE · Sociedades mercantiles, tablas 13913, 13915, 13916 y 24463', u: 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177026' },
        { n: 'INE · Índice de producción industrial, tabla 60280', u: 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736145519' },
        { n: 'Eurostat · sts_rb_q (altas y quiebras)', u: 'https://ec.europa.eu/eurostat/databrowser/view/sts_rb_q/default/table' },
      ]} />
      <p className="src">Datos revisados cada día.</p>
    </main>
  )
}
