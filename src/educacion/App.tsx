import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { BookOpen, GraduationCap, Hourglass, School } from 'lucide-react'
import { Barras, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { MapaProvincias, ESCALA_CALOR } from '../geo/MapaProvincias'
import { CCAA_DE_PROV } from '../poblacion/geo'
import { Reloj } from './Reloj'
import { Curiosidades } from '../Curiosidades'
import { extremo, primero, puesto, ultimo } from '../comun/curios'

type S = (number | null)[]
type Tres = { bajo: S; medio: S; alto: S }
type Datos = {
  fecha: string
  abandono?: { años: string[]; series: Record<string, S>; nombres: Record<string, string>; h: S; m: S }
  abandonoReg?: { años: string[]; v: Record<string, S> }
  nivel?: { años: string[]; edades: { id: string; n: string; es: Tres; ue: Tres }[] }
  nini?: { años: string[]; es: S; ue: S }
  alumnos?: { años: string[]; lista: { id: string; n: string; v: S }[] }
  ratio?: { años: string[]; lista: { id: string; n: string; es: S; ue: S }[] }
  gasto?: { años: string[]; series: Record<string, S> }
  campos?: { años: string[]; lista: { id: string; n: string; v: S; m: S }[] }
}
const SECCIONES = [
  { id: 'abandono', nombre: 'Quién se queda por el camino', icon: School },
  { id: 'nivel', nombre: 'El reloj de arena', icon: Hourglass },
  { id: 'aulas', nombre: 'Aulas y dinero', icon: BookOpen },
  { id: 'carreras', nombre: 'Qué se estudia', icon: GraduationCap },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#7cc8ff', H = '#9db8ff', M = '#ff9ecf'
const ult = (s: S | undefined): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const pts = (años: string[], s: S) => años.map((a, i) => [+a, s[i]] as [number, number]).filter(x => x[1] != null)
const EDAD: Record<string, string> = { 'Y25-34': '25 a 34 años', 'Y35-44': '35 a 44 años', 'Y45-54': '45 a 54 años', 'Y55-64': '55 a 64 años', 'Y25-64': 'Todos (25 a 64)' }

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Abandono({ d }: { d: Datos }) {
  const a = d.abandono, r = d.abandonoReg
  const finR = r ? (() => { for (let i = r.años.length - 1; i >= 0; i--) if (Object.values(r.v).filter(s => s[i] != null).length >= 15) return i; return r.años.length - 1 })() : 0
  const [k, setK] = useState(finR), [sel, setSel] = useState<string | null>(null)
  if (!a) return <p className="nota">Sin datos.</p>
  const es = a.series.ES, u = ult(es)!, i0 = es.findIndex(v => v != null), max = es.reduce<number>((x, v, i) => ((v ?? 0) > (es[x] ?? 0) ? i : x), 0)
  const h = ult(a.h), m = ult(a.m)
  const filas = r ? Object.entries(r.v).map(([n, s]) => ({ n, v: s[k] })).filter((x): x is { n: string; v: number } => x.v != null).sort((x, y) => y.v - x.v) : []
  return <div className="graficos">
    <Card t="Abandono temprano en Europa" wide lead={<>Jóvenes de 18 a 24 años que dejaron de estudiar con la ESO o menos. Europa se ha puesto como meta bajar del 9 % en 2030. Dale al botón para ver la caída desde {a.años[0]}.</>}>
      <Liston años={a.años} series={a.series} nombres={a.nombres} acc={ACC} meta={9} metaTxt="meta 2030: 9 %" titulo="Abandono temprano de la educación" dec={1} paso={10}
        frase={(año, v, p) => v != null ? <>En {año}, el <b>{nf(v, 1)} %</b> de los jóvenes españoles; {p === 1 ? 'el más alto de Europa' : `${p - 1} ${p - 1 === 1 ? 'país tenía' : 'países tenían'} más`}.</> : <>Sin dato de España en {año}.</>} />
      <p className="nota">Eurostat, encuesta de población activa. Cuanto más a la derecha, peor.</p>
    </Card>
    <Card t="Chicos y chicas" lead={<>Del {nf(es[max] ?? 0, 1)} % de {a.años[max]} al {nf(u[1], 1)} % de {a.años[u[0]]}. {h && m ? <>Lo dejan más ellos ({nf(h[1], 1)} %) que ellas ({nf(m[1], 1)} %).</> : null}</>}>
      <LineChart titulo="Abandono temprano, % de jóvenes de 18 a 24 años" alto={230} yMin={0} fy={v => `${nf(v, 0)} %`} fx={v => String(v)}
        series={[{ id: 'h', nombre: 'Chicos', color: H, datos: pts(a.años, a.h) }, { id: 'm', nombre: 'Chicas', color: M, datos: pts(a.años, a.m) }, { id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(a.años, a.series.EU27_2020 ?? []) }]} />
      <p className="nota">En {a.años[i0]} era el {nf(es[i0] ?? 0, 1)} %.</p>
    </Card>
    {r && <Card t="Por comunidad" lead={<>En {r.años[k]}, el más alto en <b>{filas[0]?.n}</b> ({nf(filas[0]?.v ?? 0, 1)} %) y el más bajo en {filas.at(-1)?.n} ({nf(filas.at(-1)?.v ?? 0, 1)} %). Mueve el año o toca una comunidad.</>}>
      <div className="reproducir"><input type="range" min={0} max={finR} value={k} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{r.años[k]}</output></div>
      <MapaProvincias grupo={c => CCAA_DE_PROV[c] ?? null} claveGrupo="ccaa" valor={c => r.v[c]?.[k] ?? null} fmt={v => `${nf(v, 1)} %`} titulo={`Abandono temprano por comunidad, ${r.años[k]}`} color={ACC} escala={ESCALA_CALOR} sel={sel} onSel={setSel}
        nota={sel ? `${sel}: ${r.v[sel]?.[k] != null ? nf(r.v[sel][k]!, 1) + ' %' : 'sin dato'} en ${r.años[k]}` : 'Cuanto más rojo, más abandono. En las comunidades pequeñas la muestra es corta y la cifra baila de un año a otro.'} />
    </Card>}
  </div>
}

function Nivel({ d }: { d: Datos }) {
  const n = d.nivel
  const [e, setE] = useState('Y25-64'), [sel, setSel] = useState<string | null>(null)
  const fin = n ? (ult(n.edades[0].es.alto)?.[0] ?? n.años.length - 1) : 0
  const [k, setK] = useState(fin)
  if (!n) return <p className="nota">Sin datos.</p>
  const g = n.edades.find(x => x.id === e)!
  const t = (x: Tres) => ({ bajo: x.bajo[k], medio: x.medio[k], alto: x.alto[k] })
  const j = n.edades.find(x => x.id === 'Y25-34'), v = n.edades.find(x => x.id === 'Y55-64')
  return <div className="graficos">
    <Card t="El reloj de arena" wide lead={<>Hasta dónde estudió la gente {e === 'Y25-64' ? 'de 25 a 64 años' : `de ${EDAD[e]}`} en {n.años[k]}. {(g.es.medio[k] ?? 0) < (g.ue.medio[k] ?? 0) - 5 ? 'En España hay poca gente en medio, y por eso la figura parece un reloj de arena:' : 'En el nivel medio:'} <b>el {nf(g.es.medio[k] ?? 0, 0)} % tiene bachillerato o FP media, frente al {nf(g.ue.medio[k] ?? 0, 0)} % en la UE</b>. Cambia la edad o el año.</>}>
      <div className="chips">{n.edades.map(x => <button key={x.id} className={e === x.id ? 'is-on' : ''} aria-pressed={e === x.id} onClick={() => setE(x.id)}>{EDAD[x.id]}</button>)}</div>
      <div className="reproducir"><input type="range" min={0} max={fin} value={k} onChange={ev => setK(+ev.target.value)} aria-label="Año" /><output>{n.años[k]}</output></div>
      <Reloj es={t(g.es)} ue={t(g.ue)} sel={sel} onSel={setSel} />
      <p className="nota">Eurostat, encuesta de población activa. Nivel más alto terminado.</p>
    </Card>
    {j && v && <Card t="Jóvenes y mayores" lead={<>Con estudios superiores: el {nf(j.es.alto[k] ?? 0, 0)} % de quienes tienen de 25 a 34 años y el {nf(v.es.alto[k] ?? 0, 0)} % de quienes tienen de 55 a 64.</>}>
      <LineChart titulo="Personas con estudios superiores" alto={230} yMin={0} fy={x => `${nf(x, 0)} %`} fx={x => String(x)}
        series={[{ id: 'j', nombre: 'España, 25-34', color: ACC, datos: pts(n.años, j.es.alto) }, { id: 'ju', nombre: 'UE, 25-34', color: '#d9e4ec', datos: pts(n.años, j.ue.alto) }, { id: 'v', nombre: 'España, 55-64', color: '#f2b880', datos: pts(n.años, v.es.alto) }]} />
    </Card>}
    {j && <Card t="Los que se quedan en la ESO" lead={<>Jóvenes de 25 a 34 años con la ESO o menos: {nf(j.es.bajo[k] ?? 0, 0)} % en España, {nf(j.ue.bajo[k] ?? 0, 0)} % en la UE.</>}>
      <LineChart titulo="Personas de 25 a 34 años con la ESO o menos" alto={230} yMin={0} fy={x => `${nf(x, 0)} %`} fx={x => String(x)}
        series={[{ id: 'es', nombre: 'España', color: '#f2b880', datos: pts(n.años, j.es.bajo) }, { id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(n.años, j.ue.bajo) }]} />
    </Card>}
  </div>
}

function Aulas({ d }: { d: Datos }) {
  const r = d.ratio, g = d.gasto, ni = d.nini
  return <div className="graficos">
    {r && (() => { const k = ult(r.lista[0].es)?.[0] ?? r.años.length - 1; return <Card t="Alumnos por profesor" lead={<>En {r.años[k]}, España tiene menos alumnos por profesor que la media europea en todas las etapas.</>}>
      <div className="duelo">{r.lista.map(x => <div key={x.id} className="duelo-f"><span>{x.n}</span>
        <div className="duelo-b"><i style={{ width: `${(x.es[k] ?? 0) / 16 * 100}%`, background: ACC }} /><b>{nf(x.es[k] ?? 0, 1)}</b><small>España</small></div>
        <div className="duelo-b"><i style={{ width: `${(x.ue[k] ?? 0) / 16 * 100}%`, background: '#d9e4ec' }} /><b>{nf(x.ue[k] ?? 0, 1)}</b><small>UE</small></div></div>)}</div>
      <p className="nota">Eurostat. Incluye centros públicos y privados; profesorado a jornada completa equivalente.</p>
    </Card> })()}
    {g && g.series.ES && (() => { const u = ult(g.series.ES)!; return <Card t="Gasto público en educación" lead={<>El {nf(u[1], 1)} % del PIB en {g.años[u[0]]}{ult(g.series.EU27_2020) ? <>; en la UE, el {nf(ult(g.series.EU27_2020)![1], 1)} %</> : null}.</>}>
      <LineChart titulo="Gasto público en educación, % del PIB" alto={220} yMin={0} fy={x => `${nf(x, 1)} %`} fx={x => String(x)}
        series={[{ id: 'es', nombre: 'España', color: ACC, datos: pts(g.años, g.series.ES) }, ...(g.series.EU27_2020 ? [{ id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(g.años, g.series.EU27_2020) }] : []), ...(['PT', 'FR', 'DE'] as const).filter(c => g.series[c]).map((c, j) => ({ id: c, nombre: { PT: 'Portugal', FR: 'Francia', DE: 'Alemania' }[c], color: ['#ff9f6e', '#c49bff', '#c3f584'][j], datos: pts(g.años, g.series[c]) }))]} />
    </Card> })()}
    {ni && (() => { const u = ult(ni.es)!, mx = ni.es.reduce<number>((a, v, i) => ((v ?? 0) > (ni.es[a] ?? 0) ? i : a), 0); return <Card t="Ni estudian ni trabajan" lead={<>El {nf(u[1], 1)} % de los jóvenes de 15 a 29 años en {ni.años[u[0]]}; en {ni.años[mx]} llegó al {nf(ni.es[mx] ?? 0, 1)} %.</>}>
      <LineChart titulo="Jóvenes de 15 a 29 años que ni estudian ni trabajan" alto={220} yMin={0} fy={x => `${nf(x, 0)} %`} fx={x => String(x)}
        series={[{ id: 'es', nombre: 'España', color: ACC, datos: pts(ni.años, ni.es) }, { id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(ni.años, ni.ue) }]} />
    </Card> })()}
  </div>
}

function Carreras({ d }: { d: Datos }) {
  const c = d.campos, a = d.alumnos
  const [orden, setOrden] = useState<'total' | 'mujeres'>('total')
  return <div className="graficos">
    {c && (() => { const k = ult(c.lista[0].v)?.[0] ?? c.años.length - 1
      const l = c.lista.map(x => ({ ...x, t: x.v[k] ?? 0, pm: (x.m[k] ?? 0) / (x.v[k] || 1) * 100 }))
      const tot = l.reduce((s, x) => s + x.t, 0), pmT = l.reduce((s, x) => s + (x.m[k] ?? 0), 0) / tot * 100
      const o = [...l].sort((x, y) => orden === 'total' ? y.t - x.t : y.pm - x.pm)
      const min = [...l].sort((x, y) => x.pm - y.pm)[0]
      return <Card t="Qué se estudia y quién lo estudia" wide lead={<>{new Intl.NumberFormat('es-ES').format(Math.round(tot))} personas terminaron estudios superiores en {c.años[k]} (FP superior, grado, máster y doctorado). El {nf(pmT, 0)} % son mujeres, pero en {min.n.toLowerCase()} solo el {nf(min.pm, 0)} %. Cada barra se parte en mujeres (rosa) y hombres (azul).</>}>
        <div className="chips"><button className={orden === 'total' ? 'is-on' : ''} onClick={() => setOrden('total')}>Por número</button><button className={orden === 'mujeres' ? 'is-on' : ''} onClick={() => setOrden('mujeres')}>Por % de mujeres</button></div>
        <div className="campos">{o.map(x => <div key={x.id} className="campo"><span>{x.n}</span><div className="campo-b" style={{ width: `${x.t / o.reduce((s, y) => Math.max(s, y.t), 1) * 100}%` }}><i style={{ width: `${x.pm}%`, background: M }} /><i style={{ width: `${100 - x.pm}%`, background: H }} /></div><b>{nf(x.t)} · {nf(x.pm, 0)} % mujeres</b></div>)}</div>
        <p className="nota">Eurostat, graduados de educación terciaria por campo de estudio (ISCED-F 2013).</p>
      </Card> })()}
    {a && (() => { const k = a.años.length - 1; return <Card t="Alumnos de estudios superiores" lead={<>Matriculados en {a.años[k]}.</>}>
      <Barras titulo={`Alumnos de estudios superiores en ${a.años[k]}`} fmt={x => nf(x)} items={a.lista.map(x => ({ id: x.id, nombre: x.n, valor: x.v[k] ?? 0, color: ACC }))} />
    </Card> })()}
  </div>
}

/** «¿Sabías que…?» de la educación, calculado con las series de Eurostat */
function curiosidades(d: Datos) {
  const ab = d.abandono, a1 = ultimo(ab?.series.ES), a0 = primero(ab?.series.ES), pa = ab ? puesto(ab as never) : null
  const h = ultimo(ab?.h), m = ultimo(ab?.m)
  const reg = d.abandonoReg ? (() => { const i = d.abandonoReg.años.length - 1; const l = Object.entries(d.abandonoReg.v).map(([n, s]) => ({ n, v: s[i] })).filter((x): x is { n: string; v: number } => x.v != null).sort((a, b) => a.v - b.v); return l.length > 2 ? { año: d.abandonoReg.años[i], mejor: l[0], peor: l.at(-1)! } : null })() : null
  const jov = d.nivel?.edades.find(e => e.id === 'Y25-34'), may = d.nivel?.edades.find(e => e.id === 'Y55-64')
  const aj = ultimo(jov?.es.alto), am = may ? may.es.alto[aj?.[0] ?? -1] : null
  const camp = d.campos ? d.campos.lista.map(c => { const u = ultimo(c.v); return u && c.m[u[0]] != null && u[1] > 0 ? { n: c.n, f: c.m[u[0]]! / u[1] * 100 } : null }).filter((x): x is { n: string; f: number } => !!x).sort((a, b) => b.f - a.f) : []
  const fp = d.alumnos?.lista.find(x => x.id === 'ED5'), gr = d.alumnos?.lista.find(x => x.id === 'ED6')
  const fpC = fp && primero(fp.v) && ultimo(fp.v) ? ultimo(fp.v)![1] / primero(fp.v)![1] - 1 : null, grC = gr && primero(gr.v) && ultimo(gr.v) ? ultimo(gr.v)![1] / primero(gr.v)![1] - 1 : null
  const rp = d.ratio?.lista[0], rpe = ultimo(rp?.es), rpu = rp && rpe ? rp.ue[rpe[0]] : null
  const ga = d.gasto ? puesto({ años: d.gasto.años, series: d.gasto.series }) : null
  const ni = ultimo(d.nini?.es), niMax = extremo(d.nini?.es)
  return [
    a1 && a0 && ab && <>El abandono escolar temprano ha pasado del {nf(a0[1], 1)} % en {ab.años[a0[0]]} al <b>{nf(a1[1], 1)} %</b> en {ab.años[a1[0]]}{a1[1] < a0[1] / 2 ? ': menos de la mitad' : ''}.{pa ? <> Aun así, España es la {pa.puesto}.ª de {pa.de} países con más abandono.</> : null}</>,
    h && m && <>Dejan los estudios antes de tiempo el <b>{nf(h[1], 1)} %</b> de los chicos y el {nf(m[1], 1)} % de las chicas.</>,
    reg && <>Por comunidades, el abandono va del {nf(reg.mejor.v, 1)} % de {reg.mejor.n} al <b>{nf(reg.peor.v, 1)} %</b> de {reg.peor.n} ({reg.año}).</>,
    aj && am != null && <>Tienen estudios superiores el <b>{nf(aj[1], 0)} %</b> de quienes tienen de 25 a 34 años, frente al {nf(am, 0)} % de los de 55 a 64.</>,
    camp.length > 2 && <>Entre los titulados, las mujeres son el <b>{nf(camp[0].f, 0)} %</b> en {camp[0].n.toLowerCase()}, pero solo el {nf(camp.at(-1)!.f, 0)} % en {camp.at(-1)!.n.toLowerCase()}.</>,
    fpC != null && grC != null && d.alumnos && <>Desde {d.alumnos.años[0]}, los alumnos de FP superior han {fpC >= 0 ? 'crecido' : 'bajado'} un <b>{nf(Math.abs(fpC) * 100, 0)} %</b>; los de grado universitario, un {nf(Math.abs(grC) * 100, 0)} % {grC >= 0 ? 'más' : 'menos'}.</>,
    rpe && rpu != null && rp && d.ratio && <>En {rp.n.toLowerCase()} hay {nf(rpe[1], 1)} alumnos por profesor en España y {nf(rpu, 1)} en la UE ({d.ratio.años[rpe[0]]}).</>,
    ga && <>España dedica a la educación el <b>{nf(ga.v, 1)} % de su PIB</b>{ga.ue != null ? <> (la UE, el {nf(ga.ue, 1)} %)</> : null}: es el {ga.puesto}.º de {ga.de} países por lo que gasta ({ga.año}).</>,
    ni && niMax && d.nini && niMax[0] !== ni[0] && <>Los jóvenes que ni estudian ni trabajan son el {nf(ni[1], 1)} %; el máximo fue en <b>{d.nini.años[niMax[0]]}</b>, con el {nf(niMax[1], 1)} %.</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/educacion.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'abandono')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><GraduationCap size={28} /><p>Cargando…</p></main>
  const ab = ult(d.abandono?.series.ES), sup = d.nivel?.edades.find(x => x.id === 'Y25-34'), su = ult(sup?.es.alto), ni = ult(d.nini?.es), med = ult(d.nivel?.edades.find(x => x.id === 'Y25-64')?.es.medio)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Educación</h1>
        <p>Quién deja de estudiar, hasta dónde llegamos, cuánto se invierte y qué se estudia, frente a Europa</p>
      </div></header>
      <div className="kpis">
        {ab && <div className="kpi"><span className="kpi-l">Abandono temprano</span><span className="kpi-v">{nf(ab[1], 1)} %</span><span className="kpi-d">de 18 a 24 años, {d.abandono!.años[ab[0]]}</span></div>}
        {su && <div className="kpi"><span className="kpi-l">Estudios superiores</span><span className="kpi-v">{nf(su[1], 0)} %</span><span className="kpi-d">de 25 a 34 años</span></div>}
        {med && <div className="kpi"><span className="kpi-l">Estudios medios</span><span className="kpi-v">{nf(med[1], 0)} %</span><span className="kpi-d">de 25 a 64 años; UE, {nf(ult(d.nivel!.edades.find(x => x.id === 'Y25-64')!.ue.medio)?.[1] ?? 0, 0)} %</span></div>}
        {ni && <div className="kpi"><span className="kpi-l">Ni estudian ni trabajan</span><span className="kpi-v">{nf(ni[1], 1)} %</span><span className="kpi-d">de 15 a 29 años</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'abandono' && <Abandono d={d} />}
        {sec === 'nivel' && <Nivel d={d} />}
        {sec === 'aulas' && <Aulas d={d} />}
        {sec === 'carreras' && <Carreras d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Eurostat · Encuesta de población activa: edat_lfse_14, edat_lfse_16, edat_lfse_03, edat_lfse_20', u: 'https://ec.europa.eu/eurostat/web/education-and-training/database' },
        { n: 'Eurostat · Estadísticas UOE de educación: educ_uoe_enrt01, educ_uoe_perp04, educ_uoe_fine06, educ_uoe_grad02', u: 'https://ec.europa.eu/eurostat/web/education-and-training/database' },
      ]} />
      <p className="src">Datos revisados cada semana. Sin PISA: la OCDE no lo ofrece como descarga abierta y estable.</p>
    </main>
  )
}
