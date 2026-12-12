import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { BotonVisor } from '../comun/BotonVisor'
import { Car, HeartCrack, MapPin } from 'lucide-react'
import { Barras, Columnas, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { MapaProvincias, ESCALA_CALOR } from '../geo/MapaProvincias'
import { CCAA_DE_PROV } from '../poblacion/geo'
import { Velas } from './Velas'
import { Curiosidades } from '../Curiosidades'
import { primero, puesto, ultimo } from '../comun/curios'

type S = (number | null)[]
type Paises = { años: string[]; series: Record<string, S>; nombres: Record<string, string> }
type Datos = {
  fecha: string; muertos?: { años: string[]; es: S }; porMillon?: Paises
  regiones?: { años: string[]; unidad: string; v: Record<string, S> }
  usuarios?: { años: string[]; lista: { id: string; n: string; v: S }[]; edades?: { id: string; n: string; v: S }[] }
  autopistas?: Paises; coches?: Paises
}
const SECCIONES = [
  { id: 'vidas', nombre: 'Vidas', icon: HeartCrack },
  { id: 'territorio', nombre: 'Por comunidad', icon: MapPin },
  { id: 'red', nombre: 'Autopistas y coches', icon: Car },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#ff8a5c'
const ult = (s: S | undefined): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const QUIEN: [RegExp, string][] = [[/pedestrian/i, 'Peatones'], [/driver/i, 'Conductores'], [/passenger/i, 'Pasajeros'], [/cycl|bicycle/i, 'Ciclistas'], [/moped|motorcycl/i, 'Motoristas'], [/car/i, 'En turismo'], [/lorr|goods|truck/i, 'En camión o furgoneta'], [/bus|coach/i, 'En autobús'], [/other|unknown/i, 'Otros']]
const quien = (n: string) => QUIEN.find(([re]) => re.test(n))?.[1] ?? n

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Vidas({ d }: { d: Datos }) {
  const m = d.muertos, pm = d.porMillon, us = d.usuarios
  if (!m) return <p className="nota">Sin datos.</p>
  const u = ult(m.es)!, i0 = m.es.findIndex(v => v != null), max = m.es.reduce<number>((a, v, i) => ((v ?? 0) > (m.es[a] ?? 0) ? i : a), 0)
  const uk = us ? (ult(us.lista[0]?.v)?.[0] ?? us.años.length - 1) : 0
  return <div className="graficos">
    <Card t="Las vidas que se han dejado de perder" wide lead={<>Personas muertas en las carreteras cada año: {nf(m.es[max] ?? 0)} en {m.años[max]} y <b>{nf(u[1])}</b> en {m.años[u[0]]}. Dale al botón y verás cómo se van apagando las velas.</>}>
      <Velas años={m.años.slice(i0)} v={m.es.slice(i0)} />
      <p className="nota">Eurostat (tran_r_acci), con los datos de la DGT: muertos en los 30 días siguientes al accidente.</p>
    </Card>
    {pm?.series.ES && <Card t="España en Europa" wide lead="Muertos en carretera por cada millón de habitantes. Cuanto más a la izquierda, mejor.">
      <Liston años={pm.años} series={pm.series} nombres={pm.nombres} acc={ACC} titulo="Muertos en carretera por millón de habitantes" dec={0} paso={50} unidad=""
        frase={(a, v, r, t) => v != null ? <>En {a}, {nf(v)} por millón en España: {t - r} {t - r === 1 ? 'país tiene' : 'países tienen'} menos, de {t}.</> : <>Sin dato de España en {a}.</>} />
    </Card>}
    {us && us.lista.length > 0 && <Card t="Quién muere" wide lead={<>Muertos en carretera en España en {us.años[uk]}, según cómo iban.</>}>
      <Barras titulo={`Muertos en carretera por tipo de usuario, ${us.años[uk]}`} fmt={x => nf(x)} items={us.lista.filter(x => x.v[uk] != null).sort((a, b) => (b.v[uk] ?? 0) - (a.v[uk] ?? 0)).map(x => ({ id: x.id, nombre: quien(x.n), valor: x.v[uk] ?? 0, color: ACC }))} />
      {us.edades && us.edades.length > 0 && (() => { const e = us.edades.filter(x => x.v[uk] != null), m = e.reduce((a, x) => (x.v[uk] ?? 0) > (a.v[uk] ?? 0) ? x : a, e[0]); return <>
        <p className="lead">Por edad, el grupo con más muertos es el de <b>{m?.n.toLowerCase()} años</b>. Ojo: los grupos no tienen el mismo tamaño.</p>
        <Columnas titulo={`Muertos en carretera por edad, ${us.años[uk]}`} fmt={x => nf(x)} items={e.map(x => ({ x: x.n, valor: x.v[uk] ?? 0, color: ACC, destacado: x === m }))} />
      </> })()}
    </Card>}
  </div>
}

function Territorio({ d }: { d: Datos }) {
  const r = d.regiones
  const fin = r ? (() => { for (let i = r.años.length - 1; i >= 0; i--) if (Object.values(r.v).filter(s => s[i] != null).length >= 15) return i; return r.años.length - 1 })() : 0
  const [k, setK] = useState(fin), [sel, setSel] = useState<string | null>(null)
  if (!r) return <p className="nota">Sin datos por comunidad.</p>
  const f = Object.entries(r.v).map(([n, s]) => ({ n, v: s[k] })).filter((x): x is { n: string; v: number } => x.v != null).sort((a, b) => b.v - a.v)
  const porHab = /HAB/.test(r.unidad)
  return <div className="graficos">
    <Card t="Por comunidad" wide lead={<>Muertos en carretera {porHab ? 'por millón de habitantes ' : ''}en {r.años[k]}: más en <b>{f[0]?.n}</b> ({nf(f[0]?.v ?? 0)}) y menos en {f.at(-1)?.n} ({nf(f.at(-1)?.v ?? 0)}). Mueve el año.</>}>
      <div className="reproducir"><input type="range" min={0} max={fin} value={k} onChange={e => setK(+e.target.value)} aria-label="Año" /><output>{r.años[k]}</output></div>
      <MapaProvincias grupo={c => CCAA_DE_PROV[c] ?? null} claveGrupo="ccaa" valor={c => r.v[c]?.[k] ?? null} fmt={v => nf(v)} titulo={`Muertos en carretera${porHab ? ' por millón de habitantes' : ''}, ${r.años[k]}`} color={ACC} escala={ESCALA_CALOR} sel={sel} onSel={setSel} nota={sel ? `${sel}: ${nf(r.v[sel]?.[k] ?? 0)}` : 'Cuanto más rojo, más muertos.'} />
      <p className="nota">Eurostat (tran_r_acci). En las comunidades pequeñas un accidente grave cambia mucho la cifra de un año.</p>
    </Card>
  </div>
}

function Red({ d }: { d: Datos }) {
  const a = d.autopistas, c = d.coches
  return <div className="graficos">
    {a?.series.ES && (() => { const u = ult(a.series.ES)!; const k = a.años.length - 1; const l = Object.entries(a.series).filter(([g]) => g !== 'EU27_2020').map(([g, s]) => ({ g, v: ult(s)?.[1] ?? 0 })).sort((x, y) => y.v - x.v); return <Card t="Kilómetros de autopista y autovía" wide lead={<>España tiene <b>{nf(u[1])} km</b> ({a.años[u[0]]}): {l[0]?.g === 'ES' ? 'la red más larga de la UE' : `la ${l.findIndex(x => x.g === 'ES') + 1}.ª red más larga`}.</>}>
      <Barras titulo={`Kilómetros de autopista por país, último dato`} fmt={x => nf(x)} limite={12} items={l.map(x => ({ id: x.g, nombre: a.nombres[x.g], valor: x.v, color: x.g === 'ES' ? ACC : '#5b7280', destacado: x.g === 'ES' }))} />
      <p className="nota">Eurostat (road_if_motorwa). Cada país da su último año; {a.años[k]} es el más reciente.</p>
    </Card> })()}
    {c?.series.ES && <Card t="Coches por cada mil habitantes" wide lead="Turismos matriculados por cada mil habitantes. Dale al botón.">
      <Liston años={c.años} series={c.series} nombres={c.nombres} acc={ACC} titulo="Turismos por cada mil habitantes" dec={0} paso={100} unidad=""
        frase={(a2, v, r, t) => v != null ? <>En {a2}, {nf(v)} coches por cada mil habitantes en España: puesto {r} de {t}.</> : null} />
    </Card>}
  </div>
}

/** «¿Sabías que…?» de las carreteras, calculado con Eurostat */
function curiosidades(d: Datos) {
  const m1 = ultimo(d.muertos?.es), m0 = primero(d.muertos?.es)
  const pm = d.porMillon ? puesto(d.porMillon, 'ES', false) : null
  const us = d.usuarios, k = us ? us.años.length - 1 : -1, ped = us?.lista.find(x => x.id === 'PED')?.v[k], totU = us?.lista.reduce((s, x) => s + (x.v[k] ?? 0), 0) ?? 0
  const may = us?.edades?.find(e => /65/.test(e.n))?.v[k], totE = us?.edades?.reduce((s, e) => s + (e.v[k] ?? 0), 0) ?? 0
  const au = d.autopistas ? puesto(d.autopistas) : null
  const co = d.coches ? puesto(d.coches) : null
  return [
    m1 && m0 && d.muertos && <>En {d.muertos.años[m0[0]]} murieron {nf(m0[1])} personas en carretera; en {d.muertos.años[m1[0]]}, {nf(m1[1])}: <b>{nf((1 - m1[1] / m0[1]) * 100, 0)} % menos</b>, aunque hay muchos más coches. Aun así, son {nf(m1[1] / 365, 1)} al día.</>,
    pm && <>Por habitante, España es el {pm.puesto}.º país de {pm.de} con menos muertos en carretera ({pm.año}).</>,
    ped != null && totU > 0 && us && <>Uno de cada {nf(totU / ped, 0)} muertos en carretera iba andando ({us.años[k]}).</>,
    may != null && totE > 0 && <>El {nf(may / totE * 100, 0)} % de los fallecidos tenía 65 años o más.</>,
    au && <>España tiene <b>{nf(au.v)} km de autopistas y autovías</b>: {au.puesto === 1 ? 'la red más larga' : `la ${au.puesto}.ª red más larga`} de Europa ({au.año}).</>,
    co && <>Hay {nf(co.v)} turismos por cada mil habitantes: puesto {co.puesto} de {co.de} ({co.año}).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/carreteras.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'vidas')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Car size={28} /><p>Cargando…</p></main>
  const u = ult(d.muertos?.es), pm = ult(d.porMillon?.series.ES), au = ult(d.autopistas?.series.ES)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Carreteras</h1>
        <p>Cuánta gente muere en la carretera y cómo ha bajado, quién, dónde, y la red de autopistas y los coches frente a Europa</p>
      </div></header>
      <BotonVisor capa="carreteras" texto="Ver el estado de las carreteras ahora" />
      <div className="kpis">
        {u && <div className="kpi"><span className="kpi-l">Muertos en carretera</span><span className="kpi-v">{nf(u[1])}</span><span className="kpi-d">en {d.muertos!.años[u[0]]}</span></div>}
        {pm && <div className="kpi"><span className="kpi-l">Por millón de habitantes</span><span className="kpi-v">{nf(pm[1])}</span><span className="kpi-d">en {d.porMillon!.años[pm[0]]}</span></div>}
        {au && <div className="kpi"><span className="kpi-l">Autopistas y autovías</span><span className="kpi-v">{nf(au[1])} km</span><span className="kpi-d">en {d.autopistas!.años[au[0]]}</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'vidas' && <Vidas d={d} />}
        {sec === 'territorio' && <Territorio d={d} />}
        {sec === 'red' && <Red d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Eurostat · seguridad vial (tran_r_acci, tran_sf_roadus), con datos de la DGT', u: 'https://ec.europa.eu/eurostat/web/transport/database' },
        { n: 'Eurostat · autopistas (road_if_motorwa) y turismos por habitante (road_eqs_carhab)', u: 'https://ec.europa.eu/eurostat/web/transport/database' },
      ]} />
      <p className="src">Datos revisados cada semana. Las incidencias de tráfico de ahora mismo están en el mapa en directo.</p>
    </main>
  )
}
