import { Migas } from '../nav/Navegacion'
import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { FlaskConical, Landmark, MapPin, Users } from 'lucide-react'
import { Apiladas, Barras, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaProvincias } from '../geo/MapaProvincias'
import { CCAA_DE_PROV } from '../poblacion/geo'
import { Gofre } from '../comun/Gofre'
import { Liston } from '../comun/Liston'
import { Curiosidades } from '../Curiosidades'
import { extremo, puesto, ultimo } from '../comun/curios'

type S = (number | null)[]
type Datos = {
  fecha: string
  pib?: { años: string[]; nombres: Record<string, string>; series: Record<string, S> }
  sectores?: { años: string[]; lista: { id: string; n: string; v: S }[]; total: S }
  fondos?: { años: string[]; lista: { id: string; n: string; v: S; ue: S }[] }
  regiones?: { años: string[]; pib: Record<string, S>; hab: Record<string, number | null>; habAño?: string }
  investigadores?: { años: string[]; unidad: string; total: S; lista: { id: string; n: string; v: S }[] }
  mujeres?: { años: string[]; es: S; ue: S; sectores: { id: string; n: string; v: number | null }[] }
  objetivos?: { años: string[]; lista: { id: string; n: string; v: S }[]; total: S }
  industrias?: { años: string[]; lista: { id: string; n: string; v: S }[] }
}
const SECCIONES = [
  { id: 'esfuerzo', nombre: 'Cuánto investigamos', icon: FlaskConical },
  { id: 'quien', nombre: 'Quién investiga', icon: Users },
  { id: 'territorio', nombre: 'Por comunidad', icon: MapPin },
  { id: 'estado', nombre: 'En qué', icon: Landmark },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#c3f584'
const COLOR: Record<string, string> = { BES: '#c3f584', HES: '#7cc8ff', GOV: '#f2b880', PNP: '#c49bff', ROW: '#ff8fb1' }
const PALETA = ['#c3f584', '#7cc8ff', '#f2b880', '#c49bff', '#ff8fb1', '#4fd1b0', '#ffd166', '#9db8ff', '#ff9f6e', '#a6f2d8', '#e0a8ff', '#b0a46f', '#7ee0b5', '#d9e4ec']
const ult = (s: S | undefined): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const pts = (años: string[], s: S) => años.map((a, i) => [+a, s[i]] as [number, number]).filter(x => x[1] != null)
const mill = (v: number) => v >= 1000 ? `${nf(v / 1000, 1)} mil M€` : `${nf(v)} M€`

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Esfuerzo({ d }: { d: Datos }) {
  const p = d.pib, f = d.fondos?.lista.some(x => x.v.some(v => v != null)) ? d.fondos : undefined
  const [k, setK] = useState<number | null>(null), [sel, setSel] = useState<string | null>(null)
  if (!p) return <p className="nota">Sin datos.</p>
  const es = p.series.ES, ue = p.series.EU27_2020
  const u = ult(es)!, u0 = es.findIndex(v => v != null)
  const max = es.reduce<number>((a, v, i) => ((v ?? -1) > (es[a] ?? -1) ? i : a), 0)
  const uue = ult(ue)
  const fk = f ? (k ?? (ult(f.lista.find(x => x.id === 'BES')?.v)?.[0] ?? f.años.length - 1)) : 0
  return <div className="graficos">
    <Card t="El listón" wide lead={<>Lo que dedica cada país europeo a investigación y desarrollo, en porcentaje de su PIB. La Unión se puso como meta el 3 %. Dale al botón para ver cómo se mueven desde {p.años[0]}.</>}>
      <Liston años={p.años} series={p.series} nombres={p.nombres} acc={ACC} meta={3} metaTxt="meta europea: 3 %" titulo="Gasto en I+D en % del PIB por país" frase={(a, v, r, t) => v != null ? <>En {a}, España dedicó a investigar el <b>{nf(v, 2)} % de su PIB</b>: puesto {r} de {t} países.</> : <>Sin dato de España en {a}.</>} />
      <p className="nota">Eurostat, gasto interior bruto en I+D. Incluye lo que gastan empresas, universidades, Administración e instituciones sin ánimo de lucro.</p>
    </Card>
    <Card t="España frente a Europa" lead={<>España pasó del {nf(es[u0] ?? 0, 2)} % en {p.años[u0]} al {nf(u[1], 2)} % en {p.años[u[0]]}. Su máximo fue en {p.años[max]} ({nf(es[max] ?? 0, 2)} %).{uue && <> La UE está en el {nf(uue[1], 2)} %: {u[1] < uue[1] ? <>a España le faltan {nf(uue[1] - u[1], 2)} puntos para la media.</> : <>España la supera.</>}</>}</>}>
      <LineChart titulo="Gasto en I+D, % del PIB" alto={230} fy={v => `${nf(v, 1)} %`} fx={v => String(v)} yMin={0}
        series={[{ id: 'es', nombre: 'España', color: ACC, datos: pts(p.años, es) }, { id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(p.años, ue ?? []) }, ...(['DE', 'PT', 'IT'] as const).filter(g => p.series[g]).map((g, j) => ({ id: g, nombre: p.nombres[g], color: ['#7cc8ff', '#ff9f6e', '#c49bff'][j], datos: pts(p.años, p.series[g]) }))]} />
    </Card>
    {f && <Card t="De cada 100 € de I+D, quién los pone" lead={<>En {f.años[fk]}: {f.lista.filter(x => x.v[fk] != null).sort((a, b) => (b.v[fk] ?? 0) - (a.v[fk] ?? 0)).map((x, j) => <span key={x.id}>{j ? ', ' : ''}{x.n.toLowerCase()} <b>{nf(x.v[fk] ?? 0, 0)}</b></span>)}. Toca una casilla.</>}>
      <div className="reproducir solo"><input type="range" min={0} max={f.años.length - 1} value={fk} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{f.años[fk]}</output></div>
      <Gofre titulo={`Quién financia la I+D en ${f.años[fk]}`} sel={sel} onSel={setSel} partes={f.lista.map(x => ({ id: x.id, n: x.n, v: x.v[fk] ?? 0, color: COLOR[x.id] }))} />
      <div className="chips">{f.lista.map(x => <button key={x.id} className={sel === x.id ? 'is-on' : ''} onClick={() => setSel(sel === x.id ? null : x.id)} style={{ ['--c' as string]: COLOR[x.id] }}><i />{x.n}{x.ue[fk] != null && <small> UE {nf(x.ue[fk]!, 0)}</small>}</button>)}</div>
      <p className="nota">«Extranjero» incluye los fondos europeos y las empresas de fuera.</p>
    </Card>}
  </div>
}

function Quien({ d }: { d: Datos }) {
  const s = d.sectores, inv = d.investigadores, m = d.mujeres
  const [sel, setSel] = useState<string | null>(null), [sm, setSm] = useState<string | null>(null)
  return <div className="graficos">
    {s && ult(s.total) && (() => {
      const u = ult(s.total)!, i0 = s.total.findIndex(v => v != null)
      const emp = s.lista.find(x => x.id === 'BES')!
      return <Card t="Quién hace la investigación" wide lead={<>España gastó <b>{mill(u[1])}</b> en I+D en {s.años[u[0]]}, {u[1] > (s.total[i0] ?? 0) ? `${nf(u[1] / (s.total[i0] ?? 1), 1)} veces lo de ${s.años[i0]}` : ''}. Las empresas hacen el {nf((emp.v[u[0]] ?? 0) / u[1] * 100, 0)} %. Toca una franja.</>}>
        <Apiladas titulo="Gasto en I+D por quién lo hace, millones de euros" xs={s.años.map(Number)} fx={v => String(v)} fy={v => mill(v)} alto={260} sel={sel} onSel={setSel} unidad="Millones de euros"
          capas={s.lista.map(x => ({ id: x.id, nombre: x.n, color: COLOR[x.id], v: x.v.map(v => v ?? 0) }))} />
        <p className="nota">Euros de cada año, sin descontar la inflación. Las caídas de 2009 a 2013 son la crisis: el gasto tardó una década en recuperarse.</p>
      </Card>
    })()}
    {inv && ult(inv.total) && (() => {
      const u = ult(inv.total)!, i0 = inv.total.findIndex(v => v != null)
      return <Card t="Cuántas personas investigan" lead={<><b>{nf(u[1])}</b> investigadores a jornada completa en {inv.años[u[0]]}{inv.total[i0] ? <>, frente a {nf(inv.total[i0]!)} en {inv.años[i0]}</> : null}. Universidades y empresas reúnen la mayoría.</>}>
        <LineChart titulo="Investigadores en equivalencia a jornada completa" alto={220} fy={v => nf(v)} fx={v => String(v)} yMin={0}
          series={inv.lista.filter(x => x.v.some(v => v)).map(x => ({ id: x.id, nombre: x.n, color: COLOR[x.id], datos: pts(inv.años, x.v) }))} />
        <p className="nota">Una persona a media jornada cuenta media. Eurostat.</p>
      </Card>
    })()}
    {m && ult(m.es) && (() => {
      const u = ult(m.es)!, ue = ult(m.ue)
      return <Card t="Mujeres que investigan" lead={<>De cada 100 investigadores, <b>{nf(u[1], 0)}</b> son mujeres ({m.años[u[0]]}){ue ? <>; en la UE, {nf(ue[1], 0)}</> : null}. Por sectores: {m.sectores.filter(x => x.v != null).map((x, j) => <span key={x.id}>{j ? ', ' : ''}{x.n.toLowerCase()} {nf(x.v!, 0)} %</span>)}.</>}>
        <Gofre titulo="Mujeres y hombres entre el personal investigador" sel={sm} onSel={setSm} partes={[{ id: 'm', n: 'Mujeres', v: u[1], color: ACC }, { id: 'h', n: 'Hombres', v: 100 - u[1], color: '#5b7280' }]} />
        <div className="chips"><button className={sm === 'm' ? 'is-on' : ''} onClick={() => setSm(sm === 'm' ? null : 'm')} style={{ ['--c' as string]: ACC }}><i />Mujeres</button><button className={sm === 'h' ? 'is-on' : ''} onClick={() => setSm(sm === 'h' ? null : 'h')} style={{ ['--c' as string]: '#5b7280' }}><i />Hombres</button></div>
      </Card>
    })()}
  </div>
}

function Territorio({ d }: { d: Datos }) {
  const r = d.regiones
  const lleno = (i: number) => r ? Object.values(r.pib).filter(s => s[i] != null).length : 0
  const fin = r ? (() => { for (let i = r.años.length - 1; i >= 0; i--) if (lleno(i) >= 15) return i; return r.años.length - 1 })() : 0
  const [k, setK] = useState(fin), [sel, setSel] = useState<string | null>(null)
  if (!r) return <p className="nota">Sin datos por comunidad.</p>
  const filas = Object.entries(r.pib).map(([n, s]) => ({ n, v: s[k] })).filter((x): x is { n: string; v: number } => x.v != null).sort((a, b) => b.v - a.v)
  const hab = Object.entries(r.hab).filter((x): x is [string, number] => x[1] != null).sort((a, b) => b[1] - a[1])
  return <div className="graficos">
    <Card t="Dónde se investiga" wide lead={<>Gasto en I+D de cada comunidad en porcentaje de su PIB, en {r.años[k]}. Encabeza <b>{filas[0]?.n}</b> ({nf(filas[0]?.v ?? 0, 2)} %) y cierra {filas.at(-1)?.n} ({nf(filas.at(-1)?.v ?? 0, 2)} %). Mueve el año o toca una comunidad.</>}>
      <div className="reproducir solo"><input type="range" min={0} max={fin} value={k} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{r.años[k]}</output></div>
      <MapaProvincias grupo={c => CCAA_DE_PROV[c] ?? null} claveGrupo="ccaa" valor={c => r.pib[c]?.[k] ?? null} fmt={v => `${nf(v, 2)} %`} titulo={`Gasto en I+D en % del PIB, ${r.años[k]}`} color={ACC} sel={sel} onSel={setSel}
        nota={sel ? `${sel}: ${r.pib[sel]?.[k] != null ? nf(r.pib[sel][k]!, 2) + ' % del PIB' : 'sin dato'}${r.hab[sel] != null ? `; ${nf(r.hab[sel]!)} € por habitante en ${r.habAño}` : ''}` : 'Cuanto más intenso el verde, más esfuerzo investigador.'} />
    </Card>
    <Card t="Euros por habitante" lead={<>Gasto en I+D por habitante en {r.habAño}. En {hab[0]?.[0]} se investiga {hab.length > 1 ? nf(hab[0][1] / hab.at(-1)![1], 0) : ''} veces más por persona que en {hab.at(-1)?.[0]}.</>}>
      <Barras titulo={`Gasto en I+D por habitante, ${r.habAño}`} fmt={v => `${nf(v)} €`} limite={20} items={hab.map(([n, v]) => ({ id: n, nombre: n, valor: v, color: ACC, destacado: n === sel, onClick: () => setSel(sel === n ? null : n) }))} />
    </Card>
  </div>
}

function Estado({ d }: { d: Datos }) {
  const o = d.objetivos, ind = d.industrias
  const [sel, setSel] = useState<string | null>(null)
  return <div className="graficos">
    {o && (() => {
      const u = ult(o.total), k = u ? u[0] : o.años.length - 1
      const orden = [...o.lista].sort((a, b) => (b.v[k] ?? 0) - (a.v[k] ?? 0))
      const t = u ? u[1] : orden.reduce((a, x) => a + (x.v[k] ?? 0), 0)
      return <Card t="En qué investiga el dinero público" wide lead={<>Lo que los presupuestos públicos destinan a I+D según su objetivo. En {o.años[k]}, {mill(t)}: lo que más, <b>{orden[0].n.toLowerCase()}</b> ({nf((orden[0].v[k] ?? 0) / t * 100, 0)} %), y después {orden[1].n.toLowerCase()} y {orden[2].n.toLowerCase()}. Toca una franja.</>}>
        <Apiladas titulo="Presupuesto público de I+D por objetivo" xs={o.años.map(Number)} fx={v => String(v)} fy={v => `${nf(v, 0)} %`} pct alto={280} sel={sel} onSel={setSel}
          capas={orden.map((x, j) => ({ id: x.id, nombre: x.n, color: PALETA[j % PALETA.length], v: x.v.map(v => v ?? 0) }))} />
        <p className="nota">Eurostat, créditos presupuestarios públicos de I+D (clasificación NABS 2007). Es lo presupuestado por las administraciones, no lo gastado. «Fondos universitarios» es la parte de la financiación general de las universidades que va a investigar; «no orientada», la investigación sin una aplicación fijada.</p>
      </Card>
    })()}
    {ind && (() => {
      const lleno = (i: number) => ind.lista.filter(x => x.v[i] != null).length
      let k = ind.años.length - 1; while (k > 0 && lleno(k) < lleno(k - 1) * 0.6) k--
      const it = ind.lista.filter(x => x.v[k] != null).map(x => ({ ...x, n: CNAE[x.id] ?? x.n })).sort((a, b) => (b.v[k] ?? 0) - (a.v[k] ?? 0))
      return <Card t="Qué industrias investigan" wide lead={<>Gasto en I+D de las empresas por actividad en {ind.años[k]}. Encabeza <b>{it[0]?.n.toLowerCase()}</b> ({mill(it[0]?.v[k] ?? 0)}), seguida de {it[1]?.n.toLowerCase()} y {it[2]?.n.toLowerCase()}.</>}>
        <Barras titulo={`Gasto en I+D de las empresas por actividad, ${ind.años[k]}`} fmt={mill} limite={14} items={it.map(x => ({ id: x.id, nombre: x.n, valor: x.v[k] ?? 0, color: ACC }))} />
        <p className="nota">Eurostat, I+D de las empresas por rama (CNAE). Algunas ramas no se publican por secreto estadístico.</p>
      </Card>
    })()}
  </div>
}

/** «¿Sabías que…?» de la ciencia, calculado con las series de Eurostat */
function curiosidades(d: Datos) {
  const p = d.pib ? puesto({ años: d.pib.años, series: d.pib.series, nombres: d.pib.nombres }) : null
  const mx = extremo(d.pib?.series.ES), pu = ultimo(d.pib?.series.ES)
  const st = ultimo(d.sectores?.total), emp = d.sectores?.lista.find(x => x.id === 'BES'), empV = st && emp ? emp.v[st[0]] : null
  const inv = ultimo(d.investigadores?.total)
  const mu = ultimo(d.mujeres?.es), muEmp = d.mujeres?.sectores.find(x => x.id === 'BES')?.v, muGov = d.mujeres?.sectores.find(x => x.id === 'GOV')?.v
  const ob = d.objetivos ? (() => { const t = ultimo(d.objetivos.total); if (!t) return null; const l = d.objetivos.lista.map(x => ({ n: x.n, v: x.v[t[0]] })).filter((x): x is { n: string; v: number } => x.v != null && !/Conocimiento|no orientada/i.test(x.n)).sort((a, b) => b.v - a.v); return { t: t[1], año: d.objetivos.años[t[0]], l } })() : null
  const rg = d.regiones ? (() => { const i = d.regiones.años.length - 1; const l = Object.entries(d.regiones.pib).map(([n, s]) => ({ n, v: s[i] })).filter((x): x is { n: string; v: number } => x.v != null).sort((a, b) => b.v - a.v); return l.length > 3 ? { año: d.regiones.años[i], l } : null })() : null
  return [
    p && <>España invierte en I+D el <b>{nf(p.v, 2)} % de su PIB</b>{p.ue != null ? <>, frente al {nf(p.ue, 2)} % de la UE</> : null}: puesto {p.puesto} de {p.de} ({p.año}). El que más, {p.primero.n} ({nf(p.primero.v, 2)} %).</>,
    mx && pu && d.pib && mx[1] > pu[1] + 0.005 && <>El máximo español fue en <b>{d.pib.años[mx[0]]}</b>, con el {nf(mx[1], 2)} %.</>,
    st && empV != null && <>Las empresas ponen <b>{nf(empV / st[1] * 100, 0)} de cada 100 €</b> que se gastan en I+D en España.</>,
    inv && d.investigadores && <>Hay {nf(inv[1])} investigadores a jornada completa ({d.investigadores.años[inv[0]]}).</>,
    mu && muEmp != null && muGov != null && <>Las mujeres son el <b>{nf(mu[1], 0)} %</b> del personal investigador: el {nf(muGov, 0)} % en la Administración, pero solo el {nf(muEmp, 0)} % en las empresas.</>,
    ob && ob.l.length > 2 && <>De los {nf(ob.t)} millones del presupuesto público de I+D ({ob.año}), la mayor parte va a la investigación general y de las universidades; entre los fines concretos manda {ob.l[0].n.toLowerCase()} ({nf(ob.l[0].v)} M€), seguida de {ob.l[1].n.toLowerCase()} ({nf(ob.l[1].v)} M€).</>,
    rg && <>Por comunidades, la I+D va del {nf(rg.l.at(-1)!.v, 2)} % del PIB de {rg.l.at(-1)!.n} al <b>{nf(rg.l[0].v, 2)} %</b> de {rg.l[0].n} ({rg.año}).</>,
  ]
}

/** Actividades que el dato guardado aún trae en inglés. */
const CNAE: Record<string, string> = { 'C13-C15': 'Textil, ropa y cuero', 'C16-C18': 'Madera, papel e impresión', C19: 'Refino de petróleo', 'C25-C30': 'Metal, electrónica, maquinaria y vehículos', C31: 'Muebles', D35_E36: 'Electricidad, gas y agua', 'E37-E39': 'Residuos y saneamiento', H50: 'Transporte marítimo', H51: 'Transporte aéreo', H52: 'Almacenes y logística', H53: 'Correos y mensajería', 'J58-J60': 'Edición, cine y televisión', L68: 'Inmobiliarias', 'M69-M71': 'Consultoría, ingeniería y servicios jurídicos', 'M73-M75': 'Publicidad y otros servicios profesionales', N77: 'Alquiler de equipos', N78: 'Empleo temporal', N79: 'Agencias de viajes', N80: 'Seguridad privada', N81: 'Limpieza y jardinería', N82: 'Servicios de oficina', P85: 'Educación', Q87_Q88: 'Residencias y servicios sociales' }

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/ciencia.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'esfuerzo')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><FlaskConical size={28} /><p>Cargando…</p></main>
  const pib = ult(d.pib?.series.ES), inv = ult(d.investigadores?.total), gasto = ult(d.sectores?.total), muj = ult(d.mujeres?.es)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <Migas />
        <h1>Ciencia e innovación</h1>
        <p>Cuánto invierte España en investigar, quién lo hace y lo paga, dónde y en qué</p>
      </div></header>
      <div className="kpis">
        {pib && <div className="kpi"><span className="kpi-l">I+D sobre el PIB</span><span className="kpi-v">{nf(pib[1], 2)} %</span><span className="kpi-d">en {d.pib!.años[pib[0]]}; la meta europea es el 3 %</span></div>}
        {gasto && <div className="kpi"><span className="kpi-l">Gasto en I+D</span><span className="kpi-v">{mill(gasto[1])}</span><span className="kpi-d">en {d.sectores!.años[gasto[0]]}</span></div>}
        {inv && <div className="kpi"><span className="kpi-l">Investigadores</span><span className="kpi-v">{nf(inv[1])}</span><span className="kpi-d">a jornada completa, {d.investigadores!.años[inv[0]]}</span></div>}
        {muj && <div className="kpi"><span className="kpi-l">Mujeres</span><span className="kpi-v">{nf(muj[1], 0)} %</span><span className="kpi-d">del personal investigador</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'esfuerzo' && <Esfuerzo d={d} />}
        {sec === 'quien' && <Quien d={d} />}
        {sec === 'territorio' && <Territorio d={d} />}
        {sec === 'estado' && <Estado d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Eurostat · Estadísticas de I+D: rd_e_gerdtot, rd_e_gerdfund, rd_e_gerdreg, rd_p_persocc, rd_p_femres, rd_e_berdindr2', u: 'https://ec.europa.eu/eurostat/web/science-technology-innovation/database' },
        { n: 'Eurostat · Créditos presupuestarios públicos de I+D por objetivo (gba_nabsfin07)', u: 'https://ec.europa.eu/eurostat/databrowser/view/gba_nabsfin07/default/table' },
      ]} />
      <p className="src">Datos revisados cada semana. Las cifras de España en estas tablas vienen de la Estadística sobre Actividades de I+D del INE.</p>
    </main>
  )
}
