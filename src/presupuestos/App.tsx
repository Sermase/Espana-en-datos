import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Euro, GlassWater, Landmark, MapPin, PieChart, Receipt, Ruler } from 'lucide-react'
import { Barras, Columnas, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaProvincias } from '../geo/MapaProvincias'
import { PROV } from '../poblacion/geo'
import { Tique, type Linea } from './Tique'
import { Vasos } from './Vasos'
import { Estado, Fondos, useEstado } from './Estado'
import { Curiosidades } from '../Curiosidades'

// [nombre, provincia, población, gasto, ingreso, IBI, gasto por capítulo ×9, ingreso por capítulo ×9, por política, por área] (miles de €)
type Muni = [string, string, number, number, number, number, number[], number[], number[], number[], ((number | null)[] | null)?]
type Datos = { fecha: string; año: number; añoLiq?: number | null; tipo: string; politicas: [string, string][]; areas: [string, string][]; capG: string[]; capI: string[]; provincias: Record<string, { pob: number; gasto: number; n: number }>; munis: Muni[] }
const SECCIONES = [
  { id: 'tu', nombre: 'Tu ayuntamiento', icon: Receipt },
  { id: 'tamano', nombre: 'Por tamaño', icon: Ruler },
  { id: 'mapa', nombre: 'Por provincia', icon: MapPin },
  { id: 'reparto', nombre: 'En qué se va', icon: PieChart },
  { id: 'gastado', nombre: 'Lo que se gasta de verdad', icon: GlassWater },
  { id: 'estado', nombre: 'El Estado', icon: Landmark },
  { id: 'fondos', nombre: 'Fondos europeos', icon: Euro },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#9fc5ff'
const TRAMOS: [number, number, string][] = [[0, 1000, 'Menos de 1.000'], [1000, 5000, '1.000 a 5.000'], [5000, 20000, '5.000 a 20.000'], [20000, 50000, '20.000 a 50.000'], [50000, 100000, '50.000 a 100.000'], [100000, 500000, '100.000 a 500.000'], [500000, 1e9, 'Más de 500.000']]
const tramoDe = (p: number) => TRAMOS.findIndex(([a, b]) => p >= a && p < b)
const ph = (miles: number, pob: number) => miles * 1000 / pob
const mediana = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const M = (miles: number) => miles >= 1e6 ? `${nf(miles / 1e6, 1)} mil M€` : miles >= 1e3 ? `${nf(miles / 1e3, 0)} M€` : `${nf(miles)} mil €`
// "Coruña (A)" o "Rozas de Madrid (Las)" → "A Coruña", "Las Rozas de Madrid"
const bonito = (s: string) => s.replace(/^(.*)\s*\((.+)\)$/, (_, a, b) => `${b}${/['’]$/.test(b) ? '' : ' '}${a}`).replace(/^(.*), (El|La|Los|Las|A|O|Os|As|L'|Els|Les|Es|Sa|Ses)$/, '$2 $1')

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Tu({ d, refs }: { d: Datos; refs: Refs }) {
  const [q, setQ] = useState(''), [sel, setSel] = useState(0)
  const m = d.munis[sel], t = tramoDe(m[2]), r = refs[t]
  const res = useMemo(() => { const n = norm(q.trim()); if (n.length < 2) return []; return d.munis.map((x, i) => [i, norm(bonito(x[0]))] as const).filter(([, s]) => s.includes(n)).sort((a, b) => (a[1].startsWith(n) ? 0 : 1) - (b[1].startsWith(n) ? 0 : 1)).slice(0, 8).map(([i]) => i) }, [q, d.munis])
  const tot = ph(m[3], m[2]), dif = r.total ? (tot / r.total - 1) * 100 : 0
  const lineas: Linea[] = d.politicas.map(([id, n], j) => ({ id, n, v: Math.round(ph(m[8][j], m[2])), ref: Math.round(r.pol[j]) })).filter(l => l.v >= 1).sort((a, b) => b.v - a.v)
  const resto = lineas.splice(11)
  if (resto.length) lineas.push({ id: 'resto', n: `Otras ${resto.length} políticas`, v: resto.reduce((s, l) => s + l.v, 0) })
  const sinPol = Math.round(tot - lineas.reduce((s, l) => s + l.v, 0))
  if (sinPol > tot * 0.05) lineas.push({ id: 'sin', n: 'Sin desglosar por política', v: sinPol })
  const ingresos = d.capI.map((n, j) => ({ id: String(j), nombre: n, valor: Math.round(ph(m[7][j], m[2])), color: ACC })).filter(x => x.valor > 0)
  return <div className="graficos">
    <Card t="Busca tu ayuntamiento" wide lead={<>{d.munis.length.toLocaleString('es-ES')} ayuntamientos con su presupuesto de {d.año}. Escribe el nombre.</>}>
      <div className="buscador">
        <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Por ejemplo, Zamora" aria-label="Nombre del municipio" />
        {res.length > 0 && <ul role="listbox">{res.map(i => <li key={i}><button onClick={() => { setSel(i); setQ('') }}>{bonito(d.munis[i][0])} <span>{PROV[d.munis[i][1]] ?? ''} · {nf(d.munis[i][2])} hab.</span></button></li>)}</ul>}
      </div>
    </Card>
    <Card t={bonito(m[0])} wide lead={<>{PROV[m[1]] ?? ''}, {nf(m[2])} habitantes. Presupuesta <b>{nf(Math.round(tot))} € por vecino</b>, {Math.abs(dif) < 1 ? 'casi lo mismo' : <>un {nf(Math.abs(Math.round(dif)))} % {dif >= 0 ? 'más' : 'menos'}</>} que lo normal en los municipios de {TRAMOS[t][2].toLowerCase()} habitantes ({nf(Math.round(r.total))} €).</>}>
      <div className="tu-doble">
        <Tique titulo={bonito(m[0])} sub={`Presupuesto ${d.año} · por habitante`} lineas={lineas} total={Math.round(tot)} pie="La rayita oscura de cada línea es lo normal (la mediana) en los municipios de su tamaño." />
        <div>
          <h3 className="sub">De dónde sale el dinero</h3>
          <Barras titulo={`Ingresos presupuestados por habitante, ${bonito(m[0])}`} fmt={v => `${nf(v)} €`} limite={9} items={ingresos} />
          {m[5] > 0 && <p className="nota">El IBI, la contribución, supone {nf(Math.round(ph(m[5], m[2])))} € por habitante (lo normal en su tamaño, {nf(Math.round(r.ibi))} €).</p>}
          <h3 className="sub">Cómo se gasta</h3>
          <Barras titulo={`Gasto por capítulos por habitante, ${bonito(m[0])}`} fmt={v => `${nf(v)} €`} limite={9} items={d.capG.map((n, j) => ({ id: String(j), nombre: n, valor: Math.round(ph(m[6][j], m[2])), color: j === 5 ? '#ffd166' : ACC })).filter(x => x.valor > 0)} />
        </div>
      </div>
    </Card>
    {m[10] && d.añoLiq && <Liquidacion m={m} año={d.añoLiq} />}
  </div>
}

function Liquidacion({ m, año }: { m: Muni; año: number }) {
  const [dG, oG, dInv, oInv, dI, rI] = m[10] as number[]
  const eG = dG ? oG / dG * 100 : 0, eI = dInv ? oInv / dInv * 100 : 0, res = (rI ?? 0) - (oG ?? 0)
  return <Card t={`Lo presupuestado y lo gastado en ${año}`} wide lead={<>Con las cuentas cerradas de {año}: de cada 100 € que tenía para gastar (créditos definitivos) gastó <b>{nf(Math.round(eG))}</b>{dInv ? <>, y de cada 100 € para inversiones, <b>{nf(Math.round(eI))}</b></> : null}. Ingresó {nf(Math.round(rI / (dI || 1) * 100))} de cada 100 € previstos y cerró con un {res >= 0 ? 'superávit' : 'déficit'} de {M(Math.abs(res))} ({nf(Math.abs(Math.round(ph(res, m[2]))))} € por vecino).</>}>
    <Vasos vasos={[{ n: 'Todo el gasto', v: eG }, ...(dInv ? [{ n: 'Inversiones', v: eI }] : [])]} />
  </Card>
}

function Gastado({ d }: { d: Datos }) {
  const con = d.munis.filter(m => m[10] && (m[10] as number[])[0])
  const S = (j: number) => con.reduce((s, m) => s + ((m[10] as number[])[j] ?? 0), 0)
  const eG = S(1) / (S(0) || 1) * 100, eI = S(3) / (S(2) || 1) * 100
  const porT = TRAMOS.map((_, t) => { const ms = con.filter(m => tramoDe(m[2]) === t && (m[10] as number[])[2] > 0); return { n: ms.length, inv: mediana(ms.map(m => (m[10] as number[])[3] / (m[10] as number[])[2] * 100)) } })
  const peor = con.filter(m => m[2] >= 20000 && (m[10] as number[])[2] > 500).map(m => ({ m, e: (m[10] as number[])[3] / (m[10] as number[])[2] * 100 })).sort((a, b) => a.e - b.e)
  return <div className="graficos">
    <Card t={`Lo que se gasta de verdad (${d.añoLiq})`} wide lead={<>Con las cuentas cerradas de {d.añoLiq} de {nf(con.length)} ayuntamientos: gastaron {nf(Math.round(eG))} de cada 100 € que tenían para gastar, pero solo <b>{nf(Math.round(eI))} de cada 100 €</b> de las inversiones.</>}>
      <Vasos vasos={[{ n: 'Todo el gasto', v: eG }, { n: 'Inversiones', v: eI }]} />
    </Card>
    <Card t="Las inversiones, según el tamaño" lead="Mediana de lo gastado en inversiones sobre lo que había para invertir.">
      <Columnas titulo="Ejecución de las inversiones del municipio mediano, por tamaño" fmt={v => `${nf(v)} %`} items={porT.map((x, i) => ({ x: TRAMOS[i][2], valor: Math.round(x.inv), color: '#ffd166' }))} />
    </Card>
    <Card t="Las ciudades que menos invierten de lo que pueden" lead="Municipios de 20.000 habitantes o más: inversiones gastadas sobre las disponibles.">
      <Barras titulo={`Ejecución de las inversiones en ${d.añoLiq}, las más bajas`} fmt={v => `${nf(v)} %`} max={100} limite={10} items={peor.slice(0, 10).map(({ m, e }) => ({ id: m[0] + m[1], nombre: bonito(m[0]), sub: PROV[m[1]], valor: Math.round(e), color: '#ffd166' }))} />
      <p className="nota">Lo que no se gasta en un año, por regla general, se anula al cerrar el ejercicio (art. 175 de la Ley de Haciendas Locales). Solo algunos créditos pueden pasar al año siguiente como «remanentes incorporados» (art. 182), y siempre con financiación: los que ya tenían el gasto comprometido, los de inversiones, los modificados en el último trimestre y los pagados con ingresos finalistas, como una subvención, que se incorporan obligatoriamente. Una ejecución baja puede ser una obra que sigue el año siguiente o dinero que se queda sin gastar.</p>
    </Card>
  </div>
}

type Refs = { total: number; ibi: number; pol: number[]; n: number }[]

function Tamano({ d, refs }: { d: Datos; refs: Refs }) {
  const [t, setT] = useState(3)
  const grandes = d.munis.filter(m => m[2] >= 20000).map(m => ({ m, v: ph(m[3], m[2]) })).sort((a, b) => b.v - a.v)
  const g0 = refs.reduce((a, r, i) => r.total > refs[a].total ? i : a, 0)
  return <div className="graficos">
    <Card t="Lo normal según el tamaño" wide lead={<>Gasto presupuestado por habitante en el municipio mediano de cada tamaño. Donde más, en los de <b>{TRAMOS[g0][2].toLowerCase()}</b> habitantes ({nf(Math.round(refs[g0].total))} €). Los pueblos pequeños pagan servicios mínimos entre pocos vecinos; las ciudades grandes tienen más servicios.</>}>
      <Columnas titulo="Gasto por habitante del municipio mediano, por tamaño" fmt={v => `${nf(v)} €`} items={refs.map((r, i) => ({ x: TRAMOS[i][2], valor: Math.round(r.total), color: ACC, destacado: i === t, onClick: () => setT(i) }))} />
      <p className="nota">{nf(refs[t].n)} municipios de {TRAMOS[t][2].toLowerCase()} habitantes. Toca una columna.</p>
    </Card>
    <Card t={`En qué gasta un municipio de ${TRAMOS[t][2].toLowerCase()}`} lead="Mediana por habitante de cada política de gasto.">
      <Barras titulo={`Gasto por habitante por política, municipios de ${TRAMOS[t][2]}`} fmt={v => `${nf(v)} €`} limite={10} items={d.politicas.map(([id, n], j) => ({ id, nombre: n, valor: Math.round(refs[t].pol[j]), color: ACC })).filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor)} />
    </Card>
    <Card t="Las ciudades que más y menos presupuestan por vecino" lead="Municipios de 20.000 habitantes o más.">
      <Barras titulo="Más gasto presupuestado por habitante (20.000 habitantes o más)" fmt={v => `${nf(v)} €`} limite={8} items={grandes.slice(0, 8).map(({ m, v }) => ({ id: m[0] + m[1], nombre: bonito(m[0]), sub: PROV[m[1]], valor: Math.round(v), color: ACC }))} />
      <Barras titulo="Menos gasto presupuestado por habitante (20.000 habitantes o más)" fmt={v => `${nf(v)} €`} limite={8} items={grandes.slice(-8).reverse().map(({ m, v }) => ({ id: m[0] + m[1], nombre: bonito(m[0]), sub: PROV[m[1]], valor: Math.round(v), color: '#5f7480' }))} />
      <p className="nota">Un año con una gran obra o con deuda que se devuelve sube mucho el gasto de un año.</p>
    </Card>
  </div>
}

function Mapa({ d }: { d: Datos }) {
  const [sel, setSel] = useState<string | null>(null)
  const v = (c: string) => { const p = d.provincias[c]; return p && p.pob ? p.gasto * 1000 / p.pob : null }
  const l = Object.keys(d.provincias).map(c => ({ c, v: v(c)! })).filter(x => x.v).sort((a, b) => b.v - a.v)
  return <div className="graficos">
    <Card t="Gasto de los ayuntamientos por habitante" wide lead={<>Suma de los presupuestos de los ayuntamientos de cada provincia entre sus vecinos. Más en <b>{PROV[l[0]?.c]}</b> ({nf(Math.round(l[0]?.v ?? 0))} €) y menos en {PROV[l.at(-1)?.c ?? '']} ({nf(Math.round(l.at(-1)?.v ?? 0))} €).</>}>
      <MapaProvincias valor={v} fmt={x => `${nf(Math.round(x))} €`} titulo={`Gasto presupuestado de los ayuntamientos por habitante, ${d.año}`} color={ACC} sel={sel} onSel={setSel} nota={sel ? `${PROV[sel]}: ${nf(Math.round(v(sel) ?? 0))} € por habitante en ${nf(d.provincias[sel]?.n ?? 0)} ayuntamientos` : 'Toca una provincia.'} />
      <p className="nota">Solo ayuntamientos: no entran diputaciones, cabildos ni consejos insulares, que en algunas provincias hacen mucho del trabajo. Sin los ayuntamientos que no enviaron su presupuesto.</p>
    </Card>
  </div>
}

function Reparto({ d }: { d: Datos }) {
  const tot = d.munis.reduce((s, m) => s + m[3], 0), pob = d.munis.reduce((s, m) => s + m[2], 0)
  const pol = d.politicas.map(([id, n], j) => ({ id, nombre: n, valor: d.munis.reduce((s, m) => s + m[8][j], 0), color: ACC })).filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor)
  const cap = d.capG.map((n, j) => ({ id: String(j), nombre: n, valor: d.munis.reduce((s, m) => s + m[6][j], 0), color: j === 5 ? '#ffd166' : ACC }))
  const ing = d.capI.map((n, j) => ({ id: String(j), nombre: n, valor: d.munis.reduce((s, m) => s + m[7][j], 0), color: ACC }))
  return <div className="graficos">
    <Card t="Todos los ayuntamientos juntos" wide lead={<>Presupuestan <b>{M(tot)}</b> para {d.año}: {nf(Math.round(tot * 1000 / pob))} € por habitante. Lo que más se lleva: {pol[0]?.nombre.toLowerCase()}.</>}>
      <Barras titulo={`Gasto presupuestado de los ayuntamientos por política, ${d.año}`} fmt={M} suma limite={12} items={pol} />
    </Card>
    <Card t="Por capítulos" lead={<>El personal se lleva el {Math.round(cap[0].valor / tot * 100)} % y las inversiones el {Math.round(cap[5].valor / tot * 100)} %.</>}>
      <Barras titulo="Gasto presupuestado por capítulo" fmt={M} suma limite={9} items={cap.filter(x => x.valor > 0)} />
    </Card>
    <Card t="De dónde sale" lead={<>Los impuestos propios (capítulos 1 y 2) son el {Math.round((ing[0].valor + ing[1].valor) / (ing.reduce((s, x) => s + x.valor, 0) || 1) * 100)} % de los ingresos; las transferencias del Estado y las comunidades, el {Math.round((ing[3].valor + ing[6].valor) / (ing.reduce((s, x) => s + x.valor, 0) || 1) * 100)} %.</>}>
      <Barras titulo="Ingresos presupuestados por capítulo" fmt={M} suma limite={9} items={ing.filter(x => x.valor > 0)} />
    </Card>
  </div>
}

/** «¿Sabías que…?» de los presupuestos municipales, calculado con CONPREL */
function curiosidades(d: Datos) {
  const M = d.munis.filter(m => m[2] > 0 && m[3] > 0), pob = M.reduce((s, m) => s + m[2], 0), gas = M.reduce((s, m) => s + m[3], 0)
  const sum = (k: 6 | 7 | 8 | 9, i: number) => M.reduce((s, m) => s + (m[k][i] ?? 0), 0)
  const ingT = d.capI.reduce((s, _, i) => s + sum(7, i), 0)
  const pol = (cod: string) => { const i = d.politicas.findIndex(p => p[0] === cod); return i < 0 ? 0 : sum(8, i) }
  const med = (l: number[]) => { const o = [...l].sort((a, b) => a - b); return o.length ? o[Math.floor(o.length / 2)] : null }
  const chico = med(M.filter(m => m[2] < 1000).map(m => ph(m[3], m[2]))), grande = med(M.filter(m => m[2] >= 500000).map(m => ph(m[3], m[2])))
  const top = M.filter(m => m[2] >= 1000).map(m => ({ m, v: ph(m[3], m[2]) })).sort((a, b) => b.v - a.v)[0]
  const pocos = M.filter(m => m[2] < 100).length
  return [
    <>Los {nf(M.length)} ayuntamientos con presupuesto en Hacienda prevén gastar <b>{nf(ph(gas, pob))} € por vecino</b> en {d.año}.</>,
    ingT > 0 && <>De cada 100 € que ingresan, <b>{nf(sum(7, 0) / ingT * 100, 0)}</b> salen de impuestos directos como el IBI, y {nf(sum(7, 3) / ingT * 100, 0)} son transferencias del Estado y de la comunidad.</>,
    gas > 0 && <>Agua, basuras, limpieza y alumbrado se llevan el {nf(pol('16') / gas * 100, 0)} % del gasto; cultura, el {nf(pol('33') / gas * 100, 1)} % y deporte, el {nf(pol('34') / gas * 100, 1)} %.</>,
    chico != null && grande != null && <>Un pueblo de menos de mil vecinos presupuesta de media <b>{nf(chico)} €</b> por habitante; una ciudad de más de medio millón, {nf(grande)} €. Los servicios mínimos cuestan lo mismo aunque haya pocos vecinos.</>,
    top && <>Entre los de mil vecinos o más, el que más presupuesta por habitante es {bonito(top.m[0])} ({PROV[top.m[1]] ?? ''}): {nf(top.v)} €.</>,
    pocos > 0 && <>{nf(pocos)} ayuntamientos gestionan un presupuesto para menos de 100 vecinos.</>,
  ]
}

function DelEstado({ sec }: { sec: 'estado' | 'fondos' }) {
  const { d, err } = useEstado()
  if (err) return <p className="nota">No se han podido cargar los datos del Estado. Vuelve a intentarlo en un rato.</p>
  if (!d) return <p className="nota">Cargando…</p>
  return sec === 'estado' ? <Estado d={d} /> : <Fondos d={d} />
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/presupuestos.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'tu')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  const refs = useMemo<Refs>(() => !d ? [] : TRAMOS.map((_, t) => {
    const ms = d.munis.filter(m => tramoDe(m[2]) === t)
    return { n: ms.length, total: mediana(ms.map(m => ph(m[3], m[2]))), ibi: mediana(ms.map(m => ph(m[5], m[2]))), pol: d.politicas.map((_, j) => mediana(ms.map(m => ph(m[8][j], m[2])))) }
  }), [d])
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Landmark size={28} /><p>Cargando…</p></main>
  const tot = d.munis.reduce((s, m) => s + m[3], 0), pob = d.munis.reduce((s, m) => s + m[2], 0)
  const delEstado = sec === 'estado' || sec === 'fondos'
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Presupuestos</h1>
        <p>El presupuesto de tu ayuntamiento, euro a euro por vecino, el del Estado y los fondos europeos</p>
      </div></header>
      {!delEstado && <div className="kpis">
        <div className="kpi"><span className="kpi-l">Ayuntamientos</span><span className="kpi-v">{nf(d.munis.length)}</span><span className="kpi-d">con presupuesto de {d.año}</span></div>
        <div className="kpi"><span className="kpi-l">Presupuestan</span><span className="kpi-v">{M(tot)}</span><span className="kpi-d">entre todos</span></div>
        <div className="kpi"><span className="kpi-l">Por habitante</span><span className="kpi-v">{nf(Math.round(tot * 1000 / pob))} €</span><span className="kpi-d">de media</span></div>
      </div>}
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'tu' && <Tu d={d} refs={refs} />}
        {sec === 'tamano' && <Tamano d={d} refs={refs} />}
        {sec === 'mapa' && <Mapa d={d} />}
        {sec === 'reparto' && <Reparto d={d} />}
        {(sec === 'estado' || sec === 'fondos') && <DelEstado sec={sec} />}
        {sec === 'gastado' && (d.añoLiq ? <Gastado d={d} /> : <p className="nota">Las cuentas cerradas llegan en la próxima actualización.</p>)}
      </motion.div>
      {!delEstado && <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />}
      {!delEstado && <p className="nota aviso">Son presupuestos iniciales: lo que cada ayuntamiento prevé gastar e ingresar a principio de año, consolidado con sus organismos y empresas, no lo que gasta al final. Faltan los ayuntamientos que no lo enviaron a Hacienda. Por habitante, con la población que da el propio inventario de Hacienda.{d.añoLiq ? ` Lo gastado de verdad sale de la liquidación de ${d.añoLiq}, con las cuentas ya cerradas.` : ''}</p>}
      <Fuentes ids={[]} pre="Fuentes" extra={[{ n: `Ministerio de Hacienda · CONPREL, presupuestos de las entidades locales ${d.año}${d.añoLiq ? ` y liquidaciones ${d.añoLiq}` : ''}`, u: 'https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL' }, { n: 'IGAE (Ministerio de Hacienda) · ejecución mensual del presupuesto del Estado y del Mecanismo de Recuperación', u: 'https://www.igae.pap.hacienda.gob.es/sitios/igae/es-ES/Contabilidad/ContabilidadPublica/CPE/EjecucionPresupuestaria/Paginas/imejecucionpresupuesto.aspx' }, { n: 'Eurostat · gov_rrf_fa y gov_rrf_use, fondos del Mecanismo de Recuperación recibidos y usados', u: 'https://ec.europa.eu/eurostat/databrowser/view/gov_rrf_use/default/table' }]} />
      <p className="src">Datos revisados cada semana.</p>
    </main>
  )
}
