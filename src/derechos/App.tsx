import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { HandHeart, MapPin, PiggyBank, Umbrella } from 'lucide-react'
import { Barras, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { Gofre } from '../comun/Gofre'
import { MapaProvincias, ESCALA_CALOR } from '../geo/MapaProvincias'
import { CCAA_DE_PROV } from '../poblacion/geo'
import { Escalera } from './Escalera'
import { Curiosidades } from '../Curiosidades'
import { puesto, ultimo } from '../comun/curios'

type S = (number | null)[]
type Datos = {
  fecha: string
  gasto?: { años: string[]; total: Record<string, S>; nombres: Record<string, string>; funciones: { id: string; n: string; es: S; ue: S }[] }
  pobreza?: { años: string[]; paises: Record<string, { sin: S; pen: S; con: S }>; nombres: Record<string, string> }
  sustitucion?: { años: string[]; series: Record<string, S>; nombres: Record<string, string> }
  pensiones?: { años: string[]; lista: { id: string; n: string; v: S }[] }
  arope?: { años: string[]; v: Record<string, S>; es: S }
}
const SECCIONES = [
  { id: 'gasto', nombre: 'Cuánto y en qué', icon: HandHeart },
  { id: 'pobreza', nombre: 'La pobreza que quitan', icon: Umbrella },
  { id: 'pensiones', nombre: 'Pensiones', icon: PiggyBank },
  { id: 'territorio', nombre: 'Por comunidad', icon: MapPin },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#ffb4a2'
const COL: Record<string, string> = { OLD: '#ffb4a2', SRV: '#c49bff', SICK: '#7cc8ff', DIS: '#4fd1b0', UNE: '#ffd166', FAM: '#ff8fb1', HOU: '#c3f584', EXCL: '#9db8ff' }
const TIPO: Record<string, string> = { OLD: 'Jubilación', AOLD: 'Jubilación anticipada', PART: 'Jubilación parcial', DIS: 'Incapacidad', SRV: 'Viudedad y orfandad', ERLM: 'Prejubilación por el mercado laboral', ERRC: 'Prejubilación por capacidad reducida' }
const ult = (s: S | undefined): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const pts = (años: string[], s: S) => años.map((a, i) => [+a, s[i]] as [number, number]).filter(x => x[1] != null)
/** último año con datos de muchos países */
const finLleno = (años: string[], series: Record<string, S>, min = 0.8) => { const n = (i: number) => Object.values(series).filter(s => s[i] != null).length; const m = Math.max(...años.map((_, i) => n(i))); for (let i = años.length - 1; i >= 0; i--) if (n(i) >= m * min) return i; return años.length - 1 }

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Gasto({ d }: { d: Datos }) {
  const g = d.gasto
  const fin = g ? (ult(g.funciones[0]?.es)?.[0] ?? g.años.length - 1) : 0
  const [k, setK] = useState(fin), [sel, setSel] = useState<string | null>(null)
  if (!g) return <p className="nota">Eurostat no ha respondido con el gasto en protección social; se vuelve a intentar cada semana.</p>
  const fs = g.funciones.filter(x => x.es[k] != null).sort((a, b) => (b.es[k] ?? 0) - (a.es[k] ?? 0))
  const tot = fs.reduce((a, x) => a + (x.es[k] ?? 0), 0)
  const f = sel ? g.funciones.find(x => x.id === sel) : null
  const old = g.funciones.find(x => x.id === 'OLD')
  return <div className="graficos">
    <Card t="Cuánto se dedica a protección social" wide lead={<>Pensiones, sanidad, paro, ayudas a familias, dependencia, vivienda y lucha contra la exclusión, en porcentaje del PIB. Dale al botón.</>}>
      <Liston años={g.años} series={g.total} nombres={g.nombres} acc={ACC} titulo="Gasto en protección social, % del PIB" dec={1} paso={10}
        frase={(a, v, r, t) => v != null ? <>En {a}, España dedicó el <b>{nf(v, 1)} % de su PIB</b>: puesto {r} de {t}.</> : <>Sin dato de España en {a}.</>} />
      <p className="nota">Eurostat, sistema europeo de estadísticas de protección social (SEEPROS). Incluye lo que pagan las administraciones y otros regímenes, no los gastos de administración.</p>
    </Card>
    <Card t="De cada 100 € de protección social" lead={<>En {g.años[k]}: {fs.slice(0, 3).map((x, j) => <span key={x.id}>{j ? ', ' : ''}{x.n.toLowerCase()} <b>{nf((x.es[k] ?? 0) / tot * 100, 0)}</b></span>)}. {f ? <>{f.n}: {nf(f.es[k] ?? 0, 1)} % del PIB en España, {nf(f.ue[k] ?? 0, 1)} % en la UE.</> : 'Toca una casilla.'}</>}>
      <div className="reproducir"><input type="range" min={0} max={fin} value={k} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{g.años[k]}</output></div>
      <Gofre titulo={`Protección social por función en ${g.años[k]}`} sel={sel} onSel={setSel} partes={fs.map(x => ({ id: x.id, n: x.n, v: x.es[k] ?? 0, color: COL[x.id] ?? ACC }))} />
      <div className="chips">{fs.map(x => <button key={x.id} className={sel === x.id ? 'is-on' : ''} onClick={() => setSel(sel === x.id ? null : x.id)} style={{ ['--c' as string]: COL[x.id] }}><i />{x.n}</button>)}</div>
    </Card>
    <Card t="España frente a la UE, función a función" lead={<>Puntos de PIB en {g.años[k]}. {old && (old.es[k] ?? 0) > (old.ue[k] ?? 0) ? 'España gasta más que la media en jubilación' : 'España gasta menos que la media en jubilación'} y {(() => { const fam = g.funciones.find(x => x.id === 'FAM'); return fam && (fam.es[k] ?? 0) < (fam.ue[k] ?? 0) ? 'menos en familia e hijos.' : 'más en familia e hijos.' })()}</>}>
      <div className="duelo">{fs.map(x => <div key={x.id} className="duelo-f"><span>{x.n}</span>
        <div className="duelo-b"><i style={{ width: `${(x.es[k] ?? 0) / 14 * 100}%`, background: COL[x.id] }} /><b>{nf(x.es[k] ?? 0, 1)}</b><small>España</small></div>
        <div className="duelo-b"><i style={{ width: `${(x.ue[k] ?? 0) / 14 * 100}%`, background: '#d9e4ec' }} /><b>{nf(x.ue[k] ?? 0, 1)}</b><small>UE</small></div></div>)}</div>
    </Card>
  </div>
}

function Pobreza({ d }: { d: Datos }) {
  const p = d.pobreza
  const fin = p ? finLleno(p.años, Object.fromEntries(Object.entries(p.paises).map(([g, t]) => [g, t.con]))) : 0
  const [k, setK] = useState(fin), [otro, setOtro] = useState('PT')
  if (!p || !p.paises.ES) return <p className="nota">Sin datos.</p>
  const t = (g: string) => ({ sin: p.paises[g]?.sin[k] ?? null, pen: p.paises[g]?.pen[k] ?? null, con: p.paises[g]?.con[k] ?? null })
  const es = t('ES'), ue = t('EU27_2020')
  const quita = (x: ReturnType<typeof t>) => x.sin != null && x.con != null ? x.sin - x.con : null
  const ef = Object.keys(p.paises).filter(g => g !== 'EU27_2020').map(g => ({ g, q: (() => { const x = t(g); return x.sin != null && x.pen != null && x.con != null ? x.pen - x.con : null })() })).filter((x): x is { g: string; q: number } => x.q != null).sort((a, b) => b.q - a.q)
  const pos = ef.findIndex(x => x.g === 'ES') + 1
  return <div className="graficos">
    <Card t="La escalera de la pobreza" wide lead={<>Sin ninguna prestación, el <b>{nf(es.sin ?? 0, 0)} %</b> de la población española estaría en riesgo de pobreza en {p.años[k]}. Las pensiones lo bajan al {nf(es.pen ?? 0, 0)} % y el resto de prestaciones (paro, familia, vivienda…) al {nf(es.con ?? 0, 0)} %. {quita(es) != null && quita(ue) != null && <>En total quitan {nf(quita(es)!, 0)} puntos; en la UE, {nf(quita(ue)!, 0)}.</>}</>}>
      <div className="reproducir"><input type="range" min={0} max={fin} value={k} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{p.años[k]}</output></div>
      <Escalera grupos={[{ id: 'ES', n: 'España', t: es }, { id: 'UE', n: 'Media de la UE', t: ue }, { id: otro, n: p.nombres[otro], t: t(otro) }]} />
      <label className="elige">Comparar también con <select value={otro} onChange={e => setOtro(e.target.value)}>{Object.keys(p.paises).filter(g => g !== 'ES' && g !== 'EU27_2020').sort((a, b) => p.nombres[a].localeCompare(p.nombres[b])).map(g => <option key={g} value={g}>{p.nombres[g]}</option>)}</select></label>
      <p className="nota">Eurostat, encuesta de condiciones de vida. Riesgo de pobreza: ingresos por debajo del 60 % de la mediana de cada país. Es un cálculo sobre los mismos hogares quitando las prestaciones, sin suponer que la gente se comportaría distinto.</p>
    </Card>
    <Card t="Lo que quitan las prestaciones que no son pensiones" lead={<>Puntos de pobreza que quitan el paro, las ayudas por hijos, la vivienda y las demás prestaciones (sin contar las pensiones) en {p.años[k]}. España es la {pos}.ª de {ef.length}.</>}>
      <Barras titulo={`Puntos de riesgo de pobreza que quitan las prestaciones sin contar pensiones, ${p.años[k]}`} fmt={x => nf(x, 1)} limite={30} items={ef.map(x => ({ id: x.g, nombre: p.nombres[x.g], valor: Math.round(x.q * 10) / 10, color: x.g === 'ES' ? ACC : '#5b7280', destacado: x.g === 'ES' }))} />
    </Card>
  </div>
}

function Pensiones({ d }: { d: Datos }) {
  const s0 = d.sustitucion, p = d.pensiones
  // Eurostat da la tasa como proporción (0,8): se pasa a porcentaje
  const s = s0 && { ...s0, series: Object.fromEntries(Object.entries(s0.series).map(([g, v]) => [g, v.map(x => x == null ? null : Math.max(...Object.values(s0.series).flat().filter((y): y is number => y != null)) <= 3 ? Math.round(x * 1000) / 10 : x)])) }
  return <div className="graficos">
    {s && s.series.ES && <Card t="La pensión frente al último sueldo" wide lead={<>Pensión mediana de quienes tienen de 65 a 74 años, en porcentaje de los ingresos de quienes trabajan y tienen de 50 a 59. Cuanto más a la derecha, más se parece la pensión a lo que se cobraba trabajando.</>}>
      <Liston años={s.años} series={s.series} nombres={s.nombres} acc={ACC} titulo="Tasa de sustitución de las pensiones" dec={0} paso={20}
        frase={(a, v, r, t) => v != null ? <>En {a}, en España la pensión equivale al <b>{nf(v, 0)} %</b> de esos ingresos: puesto {r} de {t}.</> : <>Sin dato de España en {a}.</>} />
      <p className="nota">Eurostat, tasa de sustitución agregada (ilc_pnp3). Compara grupos de edad distintos el mismo año, no a la misma persona antes y después.</p>
    </Card>}
    {p && (() => { const l = p.lista.filter(x => TIPO[x.id]), tot = p.lista.find(x => x.id === 'TOTAL'), u = ult(tot?.v), i0 = tot ? tot.v.findIndex(v => v != null) : -1
      const k = u ? u[0] : p.años.length - 1
      return <Card t="Cuántas pensiones" wide lead={<>{u ? <><b>{nf(u[1])}</b> personas cobraban al menos una pensión en {p.años[k]}{i0 >= 0 && i0 < k ? <>, {nf(u[1] - (tot!.v[i0] ?? 0))} más que en {p.años[i0]}</> : null}. </> : null}Por tipo de pensión:</>}>
        <Barras titulo={`Personas que cobran cada tipo de pensión, ${p.años[k]}`} fmt={x => nf(x)} items={l.filter(x => x.v[k] != null).sort((a, b) => (b.v[k] ?? 0) - (a.v[k] ?? 0)).map(x => ({ id: x.id, nombre: TIPO[x.id], valor: x.v[k] ?? 0, color: ACC }))} />
        {tot && <LineChart titulo="Personas que cobran una pensión" alto={200} fy={v => `${nf(v / 1e6, 1)} M`} fx={v => String(v)} series={[{ id: 't', nombre: 'Pensionistas', color: ACC, datos: pts(p.años, tot.v) }]} />}
        <p className="nota">Eurostat, beneficiarios de pensiones (spr_pns_ben). Una persona que cobra dos tipos cuenta en los dos, pero solo una vez en el total.</p>
      </Card> })()}
  </div>
}

function Territorio({ d }: { d: Datos }) {
  const a = d.arope
  const fin = a ? finLleno(a.años, a.v) : 0
  const [k, setK] = useState(fin), [sel, setSel] = useState<string | null>(null)
  if (!a) return <p className="nota">Sin datos.</p>
  const f = Object.entries(a.v).map(([n, s]) => ({ n, v: s[k] })).filter((x): x is { n: string; v: number } => x.v != null).sort((x, y) => y.v - x.v)
  return <div className="graficos">
    <Card t="Riesgo de pobreza o exclusión por comunidad" wide lead={<>Personas en riesgo de pobreza, con carencia material severa o en hogares con muy poco trabajo (la tasa AROPE), en {a.años[k]}. El más alto en <b>{f[0]?.n}</b> ({nf(f[0]?.v ?? 0, 1)} %) y el más bajo en {f.at(-1)?.n} ({nf(f.at(-1)?.v ?? 0, 1)} %){a.es[k] != null ? <>; en toda España, {nf(a.es[k]!, 1)} %</> : null}.</>}>
      <div className="reproducir"><input type="range" min={0} max={fin} value={k} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{a.años[k]}</output></div>
      <MapaProvincias grupo={c => CCAA_DE_PROV[c] ?? null} claveGrupo="ccaa" valor={c => a.v[c]?.[k] ?? null} fmt={v => `${nf(v, 1)} %`} titulo={`Tasa AROPE por comunidad, ${a.años[k]}`} color={ACC} escala={ESCALA_CALOR} sel={sel} onSel={setSel}
        nota={sel ? `${sel}: ${a.v[sel]?.[k] != null ? nf(a.v[sel][k]!, 1) + ' %' : 'sin dato'}` : 'Cuanto más rojo, más personas en riesgo.'} />
      <p className="nota">Eurostat (ilc_peps11n), con la encuesta de condiciones de vida del INE. Ceuta y Melilla tienen muestras muy pequeñas.</p>
    </Card>
  </div>
}

/** «¿Sabías que…?» de la protección social, calculado con las series de Eurostat */
function curiosidades(d: Datos) {
  const g = d.gasto, pg = g ? puesto({ años: g.años, series: g.total, nombres: g.nombres }) : null
  const fu = g?.funciones.map(f => { const u = ultimo(f.es); return u ? { n: f.n, v: u[1], ue: f.ue[u[0]] } : null }).filter((x): x is { n: string; v: number; ue: number | null } => !!x) ?? []
  const tot = fu.reduce((s, f) => s + f.v, 0), jub = fu.find(f => /Jubila/.test(f.n)), viv = fu.find(f => /Vivienda/.test(f.n)), fam = fu.find(f => /Familia/.test(f.n))
  const po = d.pobreza?.paises.ES, sin = ultimo(po?.sin), con = po && sin ? po.con[sin[0]] : null, pen = po && sin ? po.pen[sin[0]] : null
  const sus = d.sustitucion ? puesto({ años: d.sustitucion.años, series: d.sustitucion.series, nombres: d.sustitucion.nombres }) : null
  const pens = d.pensiones?.lista, ptot = ultimo(pens?.find(x => x.id === 'TOTAL')?.v), pviu = ultimo(pens?.find(x => x.id === 'SRV')?.v)
  const ar = d.arope ? (() => { const i = d.arope.años.length - 1; const l = Object.entries(d.arope.v).map(([n, s]) => ({ n, v: s[i] })).filter((x): x is { n: string; v: number } => x.v != null).sort((a, b) => a.v - b.v); return l.length > 2 ? { año: d.arope.años[i], min: l[0], max: l.at(-1)! } : null })() : null
  return [
    pg && <>España dedica a protección social el <b>{nf(pg.v, 1)} % de su PIB</b>: es la {pg.puesto}.ª de {pg.de} ({pg.año}).{pg.ue != null ? <> La UE, el {nf(pg.ue, 1)} %.</> : null}</>,
    jub && tot > 0 && <>De cada 100 € de protección social, <b>{nf(jub.v / tot * 100, 0)}</b> van a jubilaciones{fam ? <>, {nf(fam.v / tot * 100, 0)} a familias e hijos</> : null}{viv ? <> y {nf(viv.v / tot * 100, 1)} a vivienda</> : null}.</>,
    fam && fam.ue != null && <>En ayudas a familias e hijos España gasta el {nf(fam.v, 1)} % del PIB; la media de la UE, el <b>{nf(fam.ue, 1)} %</b>.</>,
    sin && con != null && <>Sin ninguna prestación, el {nf(sin[1], 0)} % de la población estaría en riesgo de pobreza; con las pensiones bajaría al {pen != null ? nf(pen, 0) : '…'} % y con todas las ayudas queda en el <b>{nf(con, 0)} %</b>.</>,
    sus && <>La pensión mediana de los jubilados de 65 a 74 años equivale al <b>{nf(sus.v * 100, 0)} %</b> del sueldo mediano de quienes tienen de 50 a 59: puesto {sus.puesto} de {sus.de} ({sus.año}).</>,
    ptot && <>Cobran alguna pensión <b>{nf(ptot[1] / 1e6, 2)} millones</b> de personas{pviu ? <>; de viudedad u orfandad, {nf(pviu[1] / 1e6, 2)} millones</> : null}.</>,
    ar && <>El riesgo de pobreza o exclusión va del {nf(ar.min.v, 1)} % de {ar.min.n} al <b>{nf(ar.max.v, 1)} %</b> de {ar.max.n} ({ar.año}).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/derechos.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'gasto')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><HandHeart size={28} /><p>Cargando…</p></main>
  const g = ult(d.gasto?.total.ES), es = d.pobreza?.paises.ES, sin = ult(es?.sin), con = ult(es?.con), pen = ult(d.pensiones?.lista.find(x => x.id === 'TOTAL')?.v)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Derechos sociales</h1>
        <p>Cuánto se dedica a pensiones, sanidad, paro y demás prestaciones, en qué, y cuánta pobreza quitan</p>
      </div></header>
      <div className="kpis">
        {g && <div className="kpi"><span className="kpi-l">Protección social</span><span className="kpi-v">{nf(g[1], 1)} %</span><span className="kpi-d">del PIB, {d.gasto!.años[g[0]]}</span></div>}
        {sin && con && <div className="kpi"><span className="kpi-l">Pobreza sin prestaciones</span><span className="kpi-v">{nf(sin[1], 0)} %</span><span className="kpi-d">con ellas, {nf(con[1], 0)} % ({d.pobreza!.años[con[0]]})</span></div>}
        {pen && <div className="kpi"><span className="kpi-l">Pensionistas</span><span className="kpi-v">{nf(pen[1] / 1e6, 2)} M</span><span className="kpi-d">en {d.pensiones!.años[pen[0]]}</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'gasto' && <Gasto d={d} />}
        {sec === 'pobreza' && <Pobreza d={d} />}
        {sec === 'pensiones' && <Pensiones d={d} />}
        {sec === 'territorio' && <Territorio d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Eurostat · Protección social (SEEPROS): gasto por función y beneficiarios de pensiones', u: 'https://ec.europa.eu/eurostat/web/social-protection/database' },
        { n: 'Eurostat · Condiciones de vida: ilc_li09, ilc_li10, ilc_li02, ilc_pnp3, ilc_peps11n', u: 'https://ec.europa.eu/eurostat/web/income-and-living-conditions/database' },
      ]} />
      <p className="src">Datos revisados cada semana. Sin datos abiertos descargables de dependencia ni del ingreso mínimo vital por provincia: el IMSERSO y la Seguridad Social los publican en informes, no como fichero.</p>
    </main>
  )
}
