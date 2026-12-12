import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Baby, Building2, CalendarDays, Home, Smile } from 'lucide-react'
import { LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { Gofre } from '../comun/Gofre'
import { MapaProvincias } from '../geo/MapaProvincias'
import { CCAA_DE_PROV } from '../poblacion/geo'
import { Hitos } from './Hitos'
import { Fiestas } from './Fiestas'
import { Curiosidades } from '../Curiosidades'
import { extremo, primero, puesto } from '../comun/curios'

type S = (number | null)[]
type Paises = { años: string[]; series: Record<string, S>; nombres: Record<string, string> }
type Datos = {
  fecha: string; emancipacion?: Paises; hijos?: Paises; edadMadre?: Paises; primerHijo?: Paises; fueraMatrimonio?: Paises
  bodas?: Paises; divorcios?: Paises; bodaEdadM?: Paises; bodaEdadH?: Paises; tamHogar?: Paises; satisfaccion?: Paises
  tiposHogar?: { años: string[]; lista: { id: string; n: string; es: S; ue: S }[] }
  fecReg?: { años: string[]; v: Record<string, S> }
}
const SECCIONES = [
  { id: 'vida', nombre: 'Los hitos de la vida', icon: Building2 },
  { id: 'familias', nombre: 'Hijos, bodas y divorcios', icon: Baby },
  { id: 'hogares', nombre: 'Cómo son los hogares', icon: Home },
  { id: 'felicidad', nombre: 'Satisfacción con la vida', icon: Smile },
  { id: 'fiestas', nombre: 'Fiestas y puentes', icon: CalendarDays },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#ff9ecf'
const ult = (s: S | undefined): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const pts = (años: string[], s: S | undefined) => (s ?? []).map((v, i) => [+años[i], v] as [number, number]).filter(x => x[1] != null)
/** alinea una serie de otra tabla a una lista de años */
const alinea = (p: Paises | undefined, g: string, años: string[]): S => p ? años.map(a => { const i = p.años.indexOf(a); return i >= 0 ? p.series[g]?.[i] ?? null : null }) : años.map(() => null)
const HOGAR: Record<string, [string, string]> = { A1_LT65: ['Una persona sola, menor de 65', '#ff9ecf'], A1_GE65: ['Una persona sola, de 65 o más', '#c49bff'], A1_DCH: ['Un adulto con hijos', '#ffd166'], A2_2LT65: ['Pareja sin hijos, menores de 65', '#7cc8ff'], A2_GE1_GE65: ['Pareja sin hijos, alguno de 65 o más', '#9db8ff'], A2_DCH1: ['Pareja con un hijo', '#4fd1b0'], A2_DCH2: ['Pareja con dos hijos', '#7ee0b5'], A2_DCH_GE3: ['Pareja con tres o más hijos', '#c3f584'], A_GE3: ['Tres o más adultos sin hijos', '#f2b880'], A_GE3_DCH: ['Tres o más adultos con hijos', '#ff9f6e'] }

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Vida({ d }: { d: Datos }) {
  const e = d.emancipacion
  const años = [...new Set([...(e?.años ?? []), ...(d.primerHijo?.años ?? []), ...(d.bodaEdadM?.años ?? [])])].filter(a => +a >= 2000).sort()
  const hitos = [
    { id: 'casa', n: 'Irse de casa de los padres', color: '#ff9ecf', es: alinea(e, 'ES', años), ue: alinea(e, 'EU27_2020', años) },
    { id: 'boda', n: 'Primera boda (mujeres)', color: '#ffd166', es: alinea(d.bodaEdadM, 'ES', años), ue: alinea(d.bodaEdadM, 'EU27_2020', años) },
    { id: 'hijo', n: 'Primer hijo (edad de la madre)', color: '#7cc8ff', es: alinea(d.primerHijo, 'ES', años), ue: alinea(d.primerHijo, 'EU27_2020', años) },
  ]
  const ue = ult(e?.series.EU27_2020), es = ult(e?.series.ES), es0 = e ? e.series.ES.findIndex(v => v != null) : -1
  return <div className="graficos">
    <Card t="Los hitos de la vida" wide lead={<>A qué edad, de media, se van los jóvenes de casa, se casan por primera vez y tienen su primer hijo, en España y en la UE. Dale al botón: todo se retrasa.</>}>
      <Hitos años={años} hitos={hitos} />
      <p className="nota">Eurostat: encuesta de población activa (emancipación) y estadísticas demográficas (bodas y nacimientos). La edad al casarse solo es de quienes se casan.</p>
    </Card>
    {e && es && <Card t="Irse de casa, en Europa" wide lead={<>En España los jóvenes se van de casa a los <b>{nf(es[1], 1)} años</b> de media ({e.años[es[0]]}){ue ? <>; en la UE, a los {nf(ue[1], 1)}</> : null}. En {e.años[es0]} era a los {nf(e.series.ES[es0] ?? 0, 1)}.</>}>
      <Liston años={e.años} series={e.series} nombres={e.nombres} acc={ACC} titulo="Edad media al irse de casa de los padres" dec={1} paso={2} desde={18} unidad=""
        frase={(a, v, r, t) => v != null ? <>En {a}, {nf(v, 1)} años: {r === 1 ? 'los que más tarde de Europa' : `${r - 1} ${r - 1 === 1 ? 'país' : 'países'} se van más tarde`} de {t}.</> : null} />
    </Card>}
  </div>
}

function Familias({ d }: { d: Datos }) {
  const h = d.hijos, f = d.fueraMatrimonio, b = d.bodas, dv = d.divorcios, r = d.fecReg
  const finR = r ? (() => { for (let i = r.años.length - 1; i >= 0; i--) if (Object.values(r.v).filter(s => s[i] != null).length >= 15) return i; return r.años.length - 1 })() : 0
  const [k, setK] = useState(finR), [sel, setSel] = useState<string | null>(null)
  const hu = ult(h?.series.ES), h0 = h ? h.series.ES.findIndex(v => v != null) : -1
  const filas = r ? Object.entries(r.v).map(([n, s]) => ({ n, v: s[k] })).filter((x): x is { n: string; v: number } => x.v != null).sort((a, c) => c.v - a.v) : []
  return <div className="graficos">
    {h && hu && <Card t="Hijos por mujer" wide lead={<>En {h.años[hu[0]]}, <b>{nf(hu[1], 2)}</b> hijos por mujer, lejos de los 2,1 que mantienen la población sin migración. En {h.años[h0]} eran {nf(h.series.ES[h0] ?? 0, 2)}.</>}>
      <Liston años={h.años.filter(a => +a >= 1990)} series={Object.fromEntries(Object.entries(h.series).map(([g, s]) => [g, s.slice(h.años.findIndex(a => +a >= 1990))]))} nombres={h.nombres} acc={ACC} meta={2.1} metaTxt="relevo generacional: 2,1" titulo="Hijos por mujer" dec={2} paso={0.5} unidad=""
        frase={(a, v, r2, t) => v != null ? <>En {a}, España, con {nf(v, 2)}, es la {t - r2 + 1}.ª por la cola de {t} países.</> : null} />
    </Card>}
    {r && <Card t="Por comunidad" lead={<>Hijos por mujer en {r.años[k]}: más en <b>{filas[0]?.n}</b> ({nf(filas[0]?.v ?? 0, 2)}) y menos en {filas.at(-1)?.n} ({nf(filas.at(-1)?.v ?? 0, 2)}).</>}>
      <div className="reproducir"><input type="range" min={0} max={finR} value={k} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{r.años[k]}</output></div>
      <MapaProvincias grupo={c => CCAA_DE_PROV[c] ?? null} claveGrupo="ccaa" valor={c => r.v[c]?.[k] ?? null} fmt={v => nf(v, 2)} titulo={`Hijos por mujer por comunidad, ${r.años[k]}`} color={ACC} sel={sel} onSel={setSel} nota={sel ? `${sel}: ${nf(r.v[sel]?.[k] ?? 0, 2)} hijos por mujer` : 'Cuanto más intenso, más hijos por mujer.'} />
    </Card>}
    {b && dv && <Card t="Bodas y divorcios" lead={<>Por cada mil habitantes: {nf(ult(b.series.ES)?.[1] ?? 0, 1)} bodas y {nf(ult(dv.series.ES)?.[1] ?? 0, 1)} divorcios en {b.años[ult(b.series.ES)?.[0] ?? 0]}. El divorcio es legal en España desde 1981.</>}>
      <LineChart titulo="Bodas y divorcios por cada mil habitantes" alto={230} yMin={0} fy={v => nf(v, 1)} fx={v => String(v)} series={[{ id: 'b', nombre: 'Bodas', color: '#ffd166', datos: pts(b.años, b.series.ES) }, { id: 'd', nombre: 'Divorcios', color: '#7cc8ff', datos: pts(dv.años, dv.series.ES) }]} />
    </Card>}
    {f && <Card t="Hijos fuera del matrimonio" lead={<>El {nf(ult(f.series.ES)?.[1] ?? 0, 0)} % de los nacimientos de {f.años[ult(f.series.ES)?.[0] ?? 0]} fue de madres no casadas; en 1980, el {nf(f.series.ES[f.años.indexOf('1980')] ?? 0, 0)} %.</>}>
      <LineChart titulo="Nacimientos de madre no casada, %" alto={230} yMin={0} fy={v => `${nf(v, 0)} %`} fx={v => String(v)} series={[{ id: 'es', nombre: 'España', color: ACC, datos: pts(f.años, f.series.ES) }, { id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(f.años, f.series.EU27_2020) }]} />
    </Card>}
  </div>
}

function Hogares({ d }: { d: Datos }) {
  const t = d.tiposHogar, th = d.tamHogar
  const [sel, setSel] = useState<string | null>(null)
  const k = t ? (ult(t.lista.find(x => x.id === 'A1')?.es)?.[0] ?? t.años.length - 1) : 0
  const partes = t ? t.lista.filter(x => HOGAR[x.id]).map(x => ({ id: x.id, n: HOGAR[x.id][0], v: x.es[k] ?? 0, color: HOGAR[x.id][1] })) : []
  const partesUE = t ? t.lista.filter(x => HOGAR[x.id]).map(x => ({ id: x.id, n: HOGAR[x.id][0], v: x.ue[k] ?? 0, color: HOGAR[x.id][1] })) : []
  const solo = t?.lista.find(x => x.id === 'A1'), s = sel ? t?.lista.find(x => x.id === sel) : null
  return <div className="graficos">
    {t && <Card t="Cien hogares" wide lead={<>Cómo son 100 hogares en España y en la UE ({t.años[k]}). En España, en {nf(solo?.es[k] ?? 0, 0)} de cada 100 vive una persona sola; en la UE, en {nf(solo?.ue[k] ?? 0, 0)}. {s ? <>{HOGAR[s.id][0]}: {nf(s.es[k] ?? 0, 1)} % en España, {nf(s.ue[k] ?? 0, 1)} % en la UE.</> : 'Toca una casilla.'}</>}>
      <div className="dos-gofres"><div><h3>España</h3><Gofre titulo="Hogares por tipo en España" sel={sel} onSel={setSel} partes={partes} /></div><div><h3>Media de la UE</h3><Gofre titulo="Hogares por tipo en la UE" sel={sel} onSel={setSel} partes={partesUE} /></div></div>
      <div className="chips">{partes.map(p => <button key={p.id} className={sel === p.id ? 'is-on' : ''} onClick={() => setSel(sel === p.id ? null : p.id)} style={{ ['--c' as string]: p.color }}><i />{p.n}</button>)}</div>
      <p className="nota">Eurostat, encuesta de condiciones de vida. «Hijos» son los menores de 18 y los de 18 a 24 que no trabajan y viven con sus padres.</p>
    </Card>}
    {th && <Card t="Personas por hogar" lead={<>{nf(ult(th.series.ES)?.[1] ?? 0, 1)} personas por hogar en España; {nf(ult(th.series.EU27_2020)?.[1] ?? 0, 1)} en la UE.</>}>
      <LineChart titulo="Tamaño medio del hogar" alto={220} fy={v => nf(v, 1)} fx={v => String(v)} series={[{ id: 'es', nombre: 'España', color: ACC, datos: pts(th.años, th.series.ES) }, { id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(th.años, th.series.EU27_2020) }]} />
    </Card>}
    {t && solo && <Card t="Quién vive solo" lead="Hogares de una sola persona, en % del total.">
      <LineChart titulo="Hogares de una persona, %" alto={220} yMin={0} fy={v => `${nf(v, 0)} %`} fx={v => String(v)} series={[{ id: 'es', nombre: 'España', color: ACC, datos: pts(t.años, solo.es) }, { id: 'ue', nombre: 'UE', color: '#d9e4ec', datos: pts(t.años, solo.ue) }]} />
    </Card>}
  </div>
}

function Felicidad({ d }: { d: Datos }) {
  const s = d.satisfaccion
  if (!s) return <p className="nota">Sin datos.</p>
  return <div className="graficos">
    <Card t="¿Cómo de satisfecho está con su vida?" wide lead={<>Nota media del 0 al 10 que da la gente mayor de 16 años a su vida en general.</>}>
      <Liston años={s.años} series={s.series} nombres={s.nombres} acc={ACC} titulo="Satisfacción con la vida, de 0 a 10" dec={1} paso={0.5} unidad="" desde={5}
        frase={(a, v, r, t) => v != null ? <>En {a}, España pone un <b>{nf(v, 1)}</b>: puesto {r} de {t}.</> : <>Sin dato de España en {a}: Eurostat solo lo pregunta algunos años.</>} />
      <p className="nota">Eurostat, módulo de bienestar de la encuesta de condiciones de vida. Se pregunta cada pocos años. La regla empieza en 5 para que se vean las diferencias, que son pequeñas.</p>
    </Card>
  </div>
}

/** «¿Sabías que…?» de la sociedad, calculado con las series de Eurostat */
function curiosidades(d: Datos) {
  const em = puesto(d.emancipacion), sat = puesto(d.satisfaccion), hij = puesto(d.hijos, 'ES', false)
  const ph = ult(d.primerHijo?.series.ES), e = ult(d.emancipacion?.series.ES)
  const minH = extremo(d.hijos?.series.ES, false), maxH = primero(d.hijos?.series.ES)
  const b = ult(d.bodas?.series.ES), dv = ult(d.divorcios?.series.ES)
  const f = ult(d.fueraMatrimonio?.series.ES), f80 = d.fueraMatrimonio ? d.fueraMatrimonio.series.ES?.[d.fueraMatrimonio.años.indexOf('1980')] : null
  const bm = ult(d.bodaEdadM?.series.ES), bh = ult(d.bodaEdadH?.series.ES)
  return [
    em && <>{em.puesto <= em.de / 3 ? 'Los jóvenes españoles están entre los que más tarde se van de casa' : 'Por la edad a la que se van de casa los jóvenes, España está'}: puesto <b>{em.puesto}</b> de {em.de} países ({em.año}). Los que más tarde, en {em.primero.n} ({nf(em.primero.v, 1)} años); los que antes, en {em.ultimo.n} ({nf(em.ultimo.v, 1)}).</>,
    ph && e && ph[1] > e[1] && <>Entre irse de casa y tener el primer hijo pasan de media <b>{nf(ph[1] - e[1], 1)} años</b>.</>,
    hij && <>Con {nf(hij.v, 2)} hijos por mujer, España es el <b>{hij.puesto === 1 ? 'país' : `${hij.puesto}.º país`} con menos hijos</b> de {hij.de} ({hij.año}). El que más tiene, {hij.ultimo.n}, con {nf(hij.ultimo.v, 2)}.</>,
    minH && maxH && d.hijos && minH[0] !== maxH[0] && <>En {d.hijos.años[maxH[0]]} había {nf(maxH[1], 2)} hijos por mujer; el mínimo llegó en <b>{d.hijos.años[minH[0]]}</b>, con {nf(minH[1], 2)}.</>,
    b && dv && dv[1] > 0 && <>Hay <b>{nf(b[1] / dv[1], 1)} bodas por cada divorcio</b> ({d.bodas!.años[b[0]]}).</>,
    bm && bh && <>La primera boda llega a los <b>{nf(bm[1], 1)}</b> años para ellas y a los <b>{nf(bh[1], 1)}</b> para ellos ({d.bodaEdadM!.años[bm[0]]}).</>,
    f && f80 != null && f80 > 0 && <>El {nf(f[1], 0)} % de los bebés nace de madres no casadas: <b>{nf(f[1] / f80, 0)} veces más</b> que en 1980.</>,
    sat && <>Satisfacción con la vida: {nf(sat.v, 1)} sobre 10, puesto <b>{sat.puesto}</b> de {sat.de} ({sat.año}). La más alta, en {sat.primero.n} ({nf(sat.primero.v, 1)}).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/sociedad.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'vida')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Home size={28} /><p>Cargando…</p></main>
  const em = ult(d.emancipacion?.series.ES), hi = ult(d.hijos?.series.ES), ph = ult(d.primerHijo?.series.ES), so = ult(d.tiposHogar?.lista.find(x => x.id === 'A1')?.es)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Sociedad</h1>
        <p>Cuándo nos vamos de casa, nos casamos y tenemos hijos, cómo son los hogares, cómo de satisfechos estamos y qué días son fiesta</p>
      </div></header>
      <div className="kpis">
        {em && <div className="kpi"><span className="kpi-l">Nos vamos de casa a los</span><span className="kpi-v">{nf(em[1], 1)}</span><span className="kpi-d">años, {d.emancipacion!.años[em[0]]}</span></div>}
        {ph && <div className="kpi"><span className="kpi-l">Primer hijo</span><span className="kpi-v">{nf(ph[1], 1)}</span><span className="kpi-d">años de la madre</span></div>}
        {hi && <div className="kpi"><span className="kpi-l">Hijos por mujer</span><span className="kpi-v">{nf(hi[1], 2)}</span><span className="kpi-d">en {d.hijos!.años[hi[0]]}</span></div>}
        {so && <div className="kpi"><span className="kpi-l">Viven solos</span><span className="kpi-v">{nf(so[1], 0)} %</span><span className="kpi-d">de los hogares</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'vida' && <Vida d={d} />}
        {sec === 'familias' && <Familias d={d} />}
        {sec === 'hogares' && <Hogares d={d} />}
        {sec === 'felicidad' && <Felicidad d={d} />}
        {sec === 'fiestas' && <Fiestas acc={ACC} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Eurostat · Demografía: demo_find, demo_nind, demo_ndivind, demo_r_find2', u: 'https://ec.europa.eu/eurostat/web/population-demography/database' },
        { n: 'Eurostat · Juventud (yth_demo_030) y condiciones de vida (ilc_lvph01, ilc_lvph02, ilc_pw01)', u: 'https://ec.europa.eu/eurostat/data/database' },
        { n: 'BOE · Relación anual de fiestas laborales (Dirección General de Trabajo)', u: 'https://www.boe.es/' },
      ]} />
      <p className="src">Datos revisados cada semana.</p>
    </main>
  )
}
