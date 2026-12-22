import { Migas } from '../nav/Navegacion'
import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Leaf, MapPin, PiggyBank, Wheat } from 'lucide-react'
import { Barras, LineChart, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { MapaProvincias } from '../geo/MapaProvincias'
import { CCAA_DE_PROV } from '../poblacion/geo'
import { Mosaico, type Grupo } from '../empresas/Mosaico'
import { Granja } from './Granja'
import { Curiosidades } from '../Curiosidades'
import { extremo, puesto, ultimo } from '../comun/curios'

type S = (number | null)[]
type G = { id: string; n: string; v: S; ue: S; hojas: { id: string; n: string; v: S; ue: S }[] }
type Datos = {
  fecha: string
  produccion?: { años: string[]; grupos: G[]; total: S; totalUE: S }
  cabaña?: Record<string, { años: string[]; es: S; ue: S }>
  personas?: { años: string[]; v: S }
  regiones?: { años: string[]; v: Record<string, S> }
  ecologica?: { años: string[]; series: Record<string, S>; nombres: Record<string, string> }
}
const SECCIONES = [
  { id: 'produce', nombre: 'Qué produce el campo', icon: Wheat },
  { id: 'granja', nombre: 'La granja', icon: PiggyBank },
  { id: 'territorio', nombre: 'Por comunidad', icon: MapPin },
  { id: 'eco', nombre: 'Ecológico', icon: Leaf },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#8fd16a'
const PALETA = ['#e3c35a', '#8fd16a', '#c3f584', '#4fd1b0', '#c9a46a', '#ff9f6e', '#b05ea8', '#9fbf4a', '#7cc8ff', '#ff8fb1', '#f2b880', '#d9e4ec', '#9db8ff']
const ult = (s: S | undefined): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const mill = (v: number) => v >= 1000 ? `${nf(v / 1000, 1)} mil M€` : `${nf(v)} M€`
const EN: Record<string, string> = { 'Green maize': 'Maíz forrajero', 'Fodder root crops (including forage beet)': 'Raíces forrajeras', 'Other forage plants': 'Otros forrajes', 'Vegetative materials used primarily for plaiting': 'Materiales para trenzar', 'Seeds': 'Semillas', 'Renting of milk quota': 'Alquiler de cuota láctea', 'Transformation of agricultural products': 'Transformación de productos agrarios', 'Other crop products - others': 'Otros cultivos' }
const es_ = (n: string) => EN[n] ?? n
const ANIMAL: Record<string, [string, string]> = { cerdos: ['Cerdos', '#ff8fb1'], ovejas: ['Ovejas', '#d9e4ec'], vacas: ['Vacas y toros', '#c9a46a'], cabras: ['Cabras', '#9fbf4a'] }

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Produce({ d }: { d: Datos }) {
  const p = d.produccion
  if (!p) return <p className="nota">Sin datos.</p>
  // el último año suele venir a medias: el mosaico acaba en el último con casi todos los grupos
  const lleno = (i: number) => p.grupos.filter(g => g.v[i] != null).length
  let n = p.años.length; while (n > 1 && lleno(n - 1) < lleno(n - 2)) n--
  const grupos: Grupo[] = p.grupos.map(g => ({ id: g.id, n: es_(g.n), v: g.v.slice(0, n), hojas: g.hojas.map(h => ({ id: h.id, n: es_(h.n), v: h.v.slice(0, n) })) }))
  const k = n - 1, tot = p.total[k] ?? grupos.reduce((a, g) => a + (g.v[k] ?? 0), 0)
  const hojas = p.grupos.flatMap(g => g.hojas.map(h => ({ ...h, n: es_(h.n), g: es_(g.n) }))).filter(h => h.v[k] != null && h.ue[k])
  const parte = hojas.map(h => ({ ...h, pct: (h.v[k] ?? 0) / (h.ue[k] ?? 1) * 100 })).filter(h => (h.v[k] ?? 0) > 150).sort((a, b) => b.pct - a.pct)
  const pUE = p.totalUE[k] ? tot / p.totalUE[k]! * 100 : null
  return <div className="graficos">
    <Card t="Lo que produce el campo" wide lead={<>Valor de la producción agraria por producto, a precios de cada año{pUE ? <>: el {nf(pUE, 1)} % de toda la de la Unión Europea</> : null}. Dale al botón o toca un grupo.</>}>
      <Mosaico años={p.años.slice(0, n)} grupos={grupos} total={p.total.slice(0, n)} que="en producción agraria" todo="Todo el campo" de="lo que produce el campo" colores={PALETA} />
      <p className="nota">Eurostat, cuentas económicas de la agricultura (en España las hace el Ministerio de Agricultura). Valor a precios básicos: incluye las subvenciones ligadas al producto.</p>
    </Card>
    <Card t="Lo que España pone en Europa" wide lead={<>Qué parte del valor de cada producción de la UE sale de España en {p.años[k]}. Encabeza <b>{parte[0]?.n.toLowerCase()}</b> ({nf(parte[0]?.pct ?? 0, 0)} %), seguida de {parte[1]?.n.toLowerCase()} y {parte[2]?.n.toLowerCase()}.</>}>
      <Barras titulo={`Parte de la producción de la UE que sale de España, ${p.años[k]}`} fmt={x => `${nf(x, 0)} %`} limite={14} items={parte.map(h => ({ id: h.id, nombre: h.n, sub: h.g === h.n ? undefined : h.g, valor: Math.round(h.pct), color: ACC }))} />
    </Card>
  </div>
}

function Corral({ d }: { d: Datos }) {
  const c = d.cabaña ?? {}, pe = d.personas
  const años = [...new Set(Object.values(c).flatMap(x => x.años))].sort()
  const alinea = (a: string[], v: S) => años.map(y => { const i = a.indexOf(y); return i >= 0 ? v[i] : null })
  const filas = [
    ...(pe ? [{ id: 'personas', n: 'Personas', color: '#7cc8ff', v: alinea(pe.años, pe.v) }] : []),
    ...Object.entries(c).map(([k, x]) => ({ id: k, n: ANIMAL[k][0], color: ANIMAL[k][1], v: alinea(x.años, x.es) })),
  ]
  const ce = c.cerdos, uc = ult(ce?.es), up = ult(pe?.v)
  const pctUE = ce && uc && ce.ue[uc[0]] ? uc[1] / ce.ue[uc[0]]! * 100 : null
  return <div className="graficos">
    <Card t="La granja de España" wide lead={<>Cuántos animales hay frente a cuántas personas. {uc && up ? <>En {ce!.años[uc[0]]} había <b>{nf(uc[1] / 1000, 1)} millones de cerdos</b> para {nf(up[1] / 1000, 1)} millones de personas{pctUE ? <>: uno de cada {nf(100 / pctUE, 0)} cerdos de la Unión Europea está en España</> : null}.</> : null} Dale al botón para verlo desde {años[0]}.</>}>
      <Granja años={años} filas={filas} />
      <p className="nota">Eurostat, censos ganaderos de noviembre-diciembre (en España, del Ministerio de Agricultura). Personas: población a 1 de enero.</p>
    </Card>
    {Object.entries(c).map(([k, x]) => { const u = ult(x.es), i0 = x.es.findIndex(v => v != null); return u && <Card key={k} t={ANIMAL[k][0]} lead={<>{nf(u[1] / 1000, 1)} millones en {x.años[u[0]]}, {u[1] >= (x.es[i0] ?? 0) ? 'más' : 'menos'} que los {nf((x.es[i0] ?? 0) / 1000, 1)} de {x.años[i0]}.{x.ue[u[0]] ? <> El {nf(u[1] / x.ue[u[0]]! * 100, 0)} % de la UE.</> : null}</>}>
      <LineChart titulo={`${ANIMAL[k][0]}, millones de cabezas`} alto={180} yMin={0} fy={v => nf(v / 1000, 1)} fx={v => String(v)} series={[{ id: k, nombre: ANIMAL[k][0], color: ANIMAL[k][1], datos: x.años.map((a, i) => [+a, x.es[i]] as [number, number]).filter(z => z[1] != null) }]} />
    </Card> })}
  </div>
}

function Territorio({ d }: { d: Datos }) {
  const r = d.regiones
  const fin = r ? (() => { for (let i = r.años.length - 1; i >= 0; i--) if (Object.values(r.v).filter(s => s[i] != null).length >= 15) return i; return r.años.length - 1 })() : 0
  const [k, setK] = useState(fin), [sel, setSel] = useState<string | null>(null)
  if (!r) return <p className="nota">Sin datos por comunidad.</p>
  const f = Object.entries(r.v).map(([n, s]) => ({ n, v: s[k] })).filter((x): x is { n: string; v: number } => x.v != null).sort((a, b) => b.v - a.v)
  const t = f.reduce((a, x) => a + x.v, 0)
  return <div className="graficos">
    <Card t="El campo de cada comunidad" wide lead={<>Valor de la producción agraria en {r.años[k]}. <b>{f[0]?.n}</b> produce el {nf((f[0]?.v ?? 0) / t * 100, 0)} % ({mill(f[0]?.v ?? 0)}), seguida de {f[1]?.n} y {f[2]?.n}.</>}>
      <div className="reproducir"><input type="range" min={0} max={fin} value={k} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{r.años[k]}</output></div>
      <MapaProvincias grupo={c => CCAA_DE_PROV[c] ?? null} claveGrupo="ccaa" valor={c => r.v[c]?.[k] ?? null} fmt={mill} titulo={`Producción agraria por comunidad, ${r.años[k]}`} color={ACC} sel={sel} onSel={setSel} nota={sel ? `${sel}: ${mill(r.v[sel]?.[k] ?? 0)}` : 'Cuanto más intenso, más produce.'} />
    </Card>
  </div>
}

function Eco({ d }: { d: Datos }) {
  const e = d.ecologica
  if (!e?.series.ES) return <p className="nota">Sin datos.</p>
  const u = ult(e.series.ES)!
  return <div className="graficos">
    <Card t="Agricultura ecológica" wide lead={<>Parte de la superficie agraria que se cultiva en ecológico: en España, el <b>{nf(u[1], 1)} %</b> en {e.años[u[0]]}. La Unión se ha puesto como meta el 25 % en 2030.</>}>
      <Liston años={e.años} series={e.series} nombres={e.nombres} acc={ACC} meta={25} metaTxt="meta 2030: 25 %" titulo="Superficie agraria ecológica" dec={1} paso={5}
        frase={(a, v, r, t) => v != null ? <>En {a}, {nf(v, 1)} %: puesto {r} de {t}.</> : <>Sin dato de España en {a}.</>} />
      <p className="nota">Eurostat (org_cropar): superficie certificada o en conversión, sobre la superficie agraria utilizada.</p>
    </Card>
  </div>
}

/** «¿Sabías que…?» del campo, calculado con las cuentas agrarias y los censos de Eurostat */
function curiosidades(d: Datos) {
  const pr = d.produccion, t = ultimo(pr?.total), tu = pr && t ? pr.totalUE[t[0]] : null
  const ac = pr?.grupos.find(g => /Aceite/i.test(g.n)), acMax = extremo(ac?.v), acMin = extremo(ac?.v, false)
  const fr = pr?.grupos.filter(g => g.v[t?.[0] ?? -1] != null).sort((a, b) => b.v[t![0]]! - a.v[t![0]]!)
  const ce = ultimo(d.cabaña?.cerdos?.es), pe = ultimo(d.personas?.v)
  const cerdos = d.cabaña?.cerdos, ceUE = cerdos && ce ? cerdos.ue[ce[0]] : null
  const eco = d.ecologica ? puesto(d.ecologica) : null
  return [
    t && tu != null && tu > 0 && <>El campo español produce <b>{nf(t[1] / 1000, 1)} mil millones de euros</b> al año: el {nf(t[1] / tu * 100, 1)} % de toda la UE ({pr!.años[t[0]]}).</>,
    fr && fr.length > 2 && <>Lo que más dinero da: {/^Animales$/i.test(fr[0].n) ? 'la venta de animales' : fr[0].n.toLowerCase()} ({nf(fr[0].v[t![0]]! / 1000, 1)} mil M€), {fr[1].n.toLowerCase()} y {fr[2].n.toLowerCase()}.</>,
    ac && acMax && acMin && pr && <>El aceite de oliva es lo más cambiante: de {nf(acMin[1])} M€ en {pr.años[acMin[0]]} a <b>{nf(acMax[1])} M€</b> en {pr.años[acMax[0]]}, según la cosecha y el precio.</>,
    ce && pe && <>Hay <b>{nf(ce[1] / pe[1] * 10, 1)} cerdos por cada 10 personas</b> en España{ceUE != null && ceUE > 0 ? <>, el {nf(ce[1] / ceUE * 100, 0)} % de todos los de la UE</> : null}.</>,
    eco && <>El {nf(eco.v, 1)} % de la superficie agraria es ecológica: puesto {eco.puesto} de {eco.de} ({eco.año}).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/agricultura.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'produce')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Wheat size={28} /><p>Cargando…</p></main>
  if (sec === 'territorio' && !d.regiones) setSec('produce')
  const t = ult(d.produccion?.total), ce = ult(d.cabaña?.cerdos?.es), ec = ult(d.ecologica?.series.ES)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <Migas />
        <h1>Campo</h1>
        <p>Qué produce la agricultura y la ganadería, cuánto pone España en Europa, los animales frente a las personas y el campo de cada comunidad</p>
      </div></header>
      <div className="kpis">
        {t && <div className="kpi"><span className="kpi-l">Producción agraria</span><span className="kpi-v">{mill(t[1])}</span><span className="kpi-d">en {d.produccion!.años[t[0]]}</span></div>}
        {ce && <div className="kpi"><span className="kpi-l">Cerdos</span><span className="kpi-v">{nf(ce[1] / 1000, 1)} M</span><span className="kpi-d">en {d.cabaña!.cerdos.años[ce[0]]}</span></div>}
        {ec && <div className="kpi"><span className="kpi-l">Ecológico</span><span className="kpi-v">{nf(ec[1], 1)} %</span><span className="kpi-d">de la superficie agraria</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.filter(x => x.id !== 'territorio' || d.regiones).map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'produce' && <Produce d={d} />}
        {sec === 'granja' && <Corral d={d} />}
        {sec === 'territorio' && <Territorio d={d} />}
        {sec === 'eco' && <Eco d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Eurostat · Cuentas económicas de la agricultura (aact_eaa01, agr_r_accts)', u: 'https://ec.europa.eu/eurostat/web/agriculture/database' },
        { n: 'Eurostat · Censos ganaderos (apro_mt_ls*), agricultura ecológica (org_cropar) y población (tps00001)', u: 'https://ec.europa.eu/eurostat/web/agriculture/database' },
      ]} />
      <p className="src">Datos revisados cada semana.</p>
    </main>
  )
}
