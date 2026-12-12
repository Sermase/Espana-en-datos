import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Anchor, Fish, Shell } from 'lucide-react'
import { Barras, Columnas, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Liston } from '../comun/Liston'
import { Puerto } from './Puerto'
import { Curiosidades } from '../Curiosidades'
import { primero, puesto, ultimo } from '../comun/curios'

type S = (number | null)[]
type Paises = { años: string[]; series: Record<string, S>; nombres: Record<string, string> }
type Lista = { año: string; lista: { id: string; n: string; v: number | null }[] }
type Datos = {
  fecha: string; capturas?: Paises; especies?: Lista
  acuicultura?: Paises & { valor: S | null; unidadValor: string | null }; acuiEspecies?: Lista
  desembarques?: { años: string[]; euros: Record<string, S>; toneladas: Record<string, S> | null; nombres: Record<string, string>; unidad: string }
  flota?: { años: string[]; barcos: Record<string, S>; gt: S | null; kw: S | null; nombres: Record<string, string> }
}
const SECCIONES = [
  { id: 'capturas', nombre: 'Lo que se pesca', icon: Fish },
  { id: 'acuicultura', nombre: 'Acuicultura', icon: Shell },
  { id: 'flota', nombre: 'La flota', icon: Anchor },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#5fd3e6'
const ult = (s: S | undefined | null): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }
const prim = (s: S | undefined | null): [number, number] | null => { if (!s) return null; const i = s.findIndex(x => x != null); return i < 0 ? null : [i, s[i]!] }
const T = (v: number) => v >= 1e6 ? `${nf(v / 1e6, 2)} M t` : `${nf(Math.round(v / 1000))} mil t`
const ES: [RegExp, string][] = [[/skipjack/i, 'Listado'], [/yellowfin/i, 'Rabil'], [/bigeye tuna/i, 'Patudo'], [/albacore/i, 'Atún blanco (bonito del norte)'], [/bluefin/i, 'Atún rojo'], [/chub mackerel/i, 'Estornino'], [/mackerel/i, 'Caballa'], [/horse mackerel|jack mackerel/i, 'Jurel'], [/pilchard|sardine/i, 'Sardina'], [/anchov/i, 'Boquerón (anchoa)'], [/blue whiting/i, 'Bacaladilla'], [/swordfish/i, 'Pez espada'], [/blue shark/i, 'Tintorera'], [/argentine hake/i, 'Merluza argentina'], [/hake/i, 'Merluza'], [/flying squid|squid/i, 'Calamar y pota'], [/octop/i, 'Pulpo'], [/mussel/i, 'Mejillón'], [/seabream|gilthead/i, 'Dorada'], [/seabass|sea bass/i, 'Lubina'], [/rainbow trout|trout/i, 'Trucha'], [/turbot/i, 'Rodaballo'], [/meagre/i, 'Corvina'], [/oyster/i, 'Ostra'], [/clam|carpet shell/i, 'Almeja'], [/cockle/i, 'Berberecho'], [/sole/i, 'Lenguado'], [/cod/i, 'Bacalao'], [/monk|angler/i, 'Rape'], [/megrim/i, 'Gallo'], [/shrimp|prawn/i, 'Gamba y langostino'], [/cuttlefish/i, 'Sepia'], [/sardinella/i, 'Alacha'], [/sturgeon/i, 'Esturión'], [/tench/i, 'Tenca'], [/mullet/i, 'Mújol'], [/carp/i, 'Carpa'], [/tuna/i, 'Atunes']]
const es = (n: string) => ES.find(([re]) => re.test(n))?.[1] ?? n

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function Capturas({ d }: { d: Datos }) {
  const c = d.capturas, e = d.especies
  if (!c?.series.ES) return <p className="nota">Sin datos de capturas.</p>
  const s = c.series.ES, u = ult(s)!, p = prim(s)!, max = s.reduce<number>((a, v, i) => (v ?? 0) > (s[a] ?? 0) ? i : a, 0)
  return <div className="graficos">
    <Card t="Lo que pescan los barcos españoles" wide lead={<>{T(u[1])} en {c.años[u[0]]}, {u[1] < p[1] ? 'menos' : 'más'} que en {c.años[p[0]]} ({T(p[1])}); el máximo fue en {c.años[max]} ({T(s[max] ?? 0)}). Incluye lo que se pesca lejos, en el Índico o el Atlántico sur.</>}>
      <Columnas titulo="Capturas de la flota española, toneladas de peso vivo" fmt={v => T(v)} cadaX={5} items={c.años.map((a, i) => ({ x: a, valor: s[i] ?? 0, color: ACC, destacado: i === u[0] })).filter(x => x.valor > 0)} />
    </Card>
    <Card t="España en Europa" wide lead="Toneladas pescadas por la flota de cada país. Dale al botón.">
      <Liston años={c.años} series={Object.fromEntries(Object.entries(c.series).filter(([g]) => g !== 'EU27_2020').map(([g, x]) => [g, x.map(v => v == null ? null : Math.round(v / 1000))]))} nombres={c.nombres} acc={ACC} titulo="Capturas por país, miles de toneladas" dec={0} paso={500} unidad=""
        frase={(a, v, r, t) => v != null ? <>En {a}, {nf(v)} mil toneladas: España es {r === 1 ? 'la primera' : `la ${r}.ª`} de {t}.</> : null} />
    </Card>
    {e && e.lista.length > 0 && <Card t="Qué se pesca" wide lead={<>Las especies con más capturas en {e.año}: {es(e.lista[0].n).toLowerCase()}, {es(e.lista[1]?.n ?? '').toLowerCase()} y {es(e.lista[2]?.n ?? '').toLowerCase()}.</>}>
      <Barras titulo={`Capturas de la flota española por especie, ${e.año}`} fmt={T} limite={12} items={e.lista.filter(x => x.v).map(x => ({ id: x.id, nombre: es(x.n), sub: es(x.n) === x.n ? undefined : x.n.split(' (')[0], valor: x.v!, color: ACC }))} />
    </Card>}
  </div>
}

function Acuicultura({ d }: { d: Datos }) {
  const a = d.acuicultura, e = d.acuiEspecies
  if (!a?.series.ES) return <p className="nota">Sin datos de acuicultura.</p>
  const s = a.series.ES, u = ult(s)!, l = Object.entries(a.series).filter(([g]) => g !== 'EU27_2020').map(([g, x]) => ({ g, v: ult(x)?.[1] ?? 0 })).sort((x, y) => y.v - x.v)
  const val = ult(a.valor), NOUE = new Set(['NO', 'IS', 'UK', 'CH', 'TR', 'RS', 'ME', 'MK', 'AL', 'BA', 'LI', 'XK', 'UA', 'MD', 'GE'])
  const lUE = l.filter(x => !NOUE.has(x.g)), pos = lUE.findIndex(x => x.g === 'ES') + 1
  return <div className="graficos">
    <Card t="Lo que se cría" wide lead={<>{T(u[1])} criadas en {a.años[u[0]]}{val ? <>, por {nf(Math.round(val[1] / (/THS/.test(a.unidadValor ?? '') ? 1000 : 1e6)))} millones de euros</> : null}. España es {pos === 1 ? 'el primer productor' : `el ${pos}.º productor`} de la UE, sobre todo por el mejillón gallego.</>}>
      <Columnas titulo="Acuicultura en España, toneladas" fmt={T} cadaX={5} items={a.años.map((y, i) => ({ x: y, valor: s[i] ?? 0, color: ACC, destacado: i === u[0] })).filter(x => x.valor > 0)} />
    </Card>
    {e && e.lista.length > 0 && <Card t="Qué se cría" lead={`Especies de acuicultura por toneladas, ${e.año}.`}>
      <Barras titulo={`Acuicultura por especie, ${e.año}`} fmt={T} limite={8} items={e.lista.filter(x => x.v).map(x => ({ id: x.id, nombre: es(x.n), sub: es(x.n) === x.n ? undefined : x.n.split(' (')[0], valor: x.v!, color: ACC }))} />
    </Card>}
    <Card t="Los mayores productores de Europa" lead="Toneladas criadas, último año de cada país. Noruega no es de la UE.">
      <Barras titulo="Acuicultura por país, toneladas" fmt={T} limite={8} items={l.slice(0, 8).map(x => ({ id: x.g, nombre: a.nombres[x.g], valor: x.v, color: x.g === 'ES' ? ACC : '#5f7480', destacado: x.g === 'ES' }))} />
    </Card>
  </div>
}

function Flota({ d }: { d: Datos }) {
  const f = d.flota, ds = d.desembarques
  return <div className="graficos">
    {f?.barcos.ES && <Card t="El puerto se vacía" wide lead={<>La flota pesquera española tiene {nf(ult(f.barcos.ES)![1])} barcos ({f.años[ult(f.barcos.ES)![0]]}). Es la que más capacidad tiene de la UE, pero cada año hay menos barcos: se desguazan con ayudas para ajustar la flota a lo que se puede pescar. Dale al botón.</>}>
      <Puerto años={f.años} v={f.barcos.ES} />
    </Card>}
    {f?.gt && ult(f.gt) && <Card t="Menos barcos, ¿y más grandes?" lead={(() => { const g = f.gt!, k = ult(g)!, j = prim(g)!, b = f.barcos.ES!, bk = b[k[0]], bj = b[j[0]]; return <>Arqueo medio por barco: {bj ? nf(Math.round(j[1] / bj)) : '—'} GT en {f.años[j[0]]} y {bk ? nf(Math.round(k[1] / bk)) : '—'} GT en {f.años[k[0]]}.</> })()}>
      <Columnas titulo="Arqueo de la flota española (GT)" fmt={v => nf(v)} cadaX={5} items={f.años.map((y, i) => ({ x: y, valor: f.gt![i] ?? 0, color: ACC })).filter(x => x.valor > 0)} />
    </Card>}
    {ds?.euros.ES && ult(ds.euros.ES) && <Card t="Lo que vale la pesca en puerto" lead={<>Desembarques en puertos españoles: {nf(Math.round(ult(ds.euros.ES)![1] / (/THS/.test(ds.unidad) ? 1000 : 1e6)))} millones de euros en {ds.años[ult(ds.euros.ES)![0]]}.</>}>
      <Columnas titulo="Valor de los desembarques en España" fmt={v => `${nf(Math.round(v / (/THS/.test(ds.unidad) ? 1000 : 1e6)))} M€`} cadaX={3} items={ds.años.map((y, i) => ({ x: y, valor: ds.euros.ES[i] ?? 0, color: ACC })).filter(x => x.valor > 0)} />
    </Card>}
  </div>
}

/** «¿Sabías que…?» de la pesca, calculado con las tablas de Eurostat */
function curiosidades(d: Datos) {
  const es = (n: string) => ES.find(([r]) => r.test(n))?.[1] ?? n.split('(')[0].trim()
  const cap = d.capturas ? puesto(d.capturas) : null
  const sp = d.especies?.lista.filter(x => x.v != null).sort((a, b) => b.v! - a.v!) ?? [], spT = sp.reduce((s, x) => s + x.v!, 0)
  const aq = d.acuiEspecies?.lista.filter(x => x.v != null).sort((a, b) => b.v! - a.v!) ?? [], aqT = aq.reduce((s, x) => s + x.v!, 0)
  const b0 = primero(d.flota?.barcos.ES), b1 = ultimo(d.flota?.barcos.ES)
  const de = ultimo(d.desembarques?.euros.ES), dt = d.desembarques?.toneladas && de ? d.desembarques.toneladas.ES?.[de[0]] : null
  return [
    cap && <>La flota española es la <b>{cap.puesto === 1 ? 'que más pesca' : `${cap.puesto}.ª que más pesca`}</b> de la UE: {nf(cap.v / 1000)} mil toneladas en {cap.año}.</>,
    sp.length > 2 && spT > 0 && <>Lo que más pescan los barcos españoles es {es(sp[0].n).toLowerCase()} ({nf(sp[0].v! / spT * 100, 0)} % del total), seguido de {es(sp[1].n).toLowerCase()} y {es(sp[2].n).toLowerCase()}.</>,
    aq.length > 1 && aqT > 0 && <>De cada 100 kilos que salen de la acuicultura española, <b>{nf(aq[0].v! / aqT * 100, 0)}</b> son de {es(aq[0].n).toLowerCase()}.</>,
    b0 && b1 && d.flota && <>En {d.flota.años[b0[0]]} había {nf(b0[1])} pesqueros; hoy, <b>{nf(b1[1])}</b>: {nf((1 - b1[1] / b0[1]) * 100, 0)} % menos.</>,
    de && dt != null && dt > 0 && <>El pescado desembarcado en puertos españoles se paga de media a <b>{nf(de[1] / (dt * 1000), 2)} € el kilo</b> en primera venta ({d.desembarques!.años[de[0]]}).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/pesca.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'capturas')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Fish size={28} /><p>Cargando…</p></main>
  const c = ult(d.capturas?.series.ES), a = ult(d.acuicultura?.series.ES), b = ult(d.flota?.barcos.ES)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Mar y pesca</h1>
        <p>Lo que pesca la flota española y lo que se cría, frente a Europa, y un puerto que cada año tiene menos barcos</p>
      </div></header>
      <div className="kpis">
        {c && <div className="kpi"><span className="kpi-l">Capturas</span><span className="kpi-v">{T(c[1])}</span><span className="kpi-d">en {d.capturas!.años[c[0]]}</span></div>}
        {a && <div className="kpi"><span className="kpi-l">Acuicultura</span><span className="kpi-v">{T(a[1])}</span><span className="kpi-d">en {d.acuicultura!.años[a[0]]}</span></div>}
        {b && <div className="kpi"><span className="kpi-l">Barcos de pesca</span><span className="kpi-v">{nf(b[1])}</span><span className="kpi-d">en {d.flota!.años[b[0]]}</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'capturas' && <Capturas d={d} />}
        {sec === 'acuicultura' && <Acuicultura d={d} />}
        {sec === 'flota' && <Flota d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[{ n: 'Eurostat · pesca (fish_ca_main, fish_aq2a, fish_ld_main, fish_fleet_alt)', u: 'https://ec.europa.eu/eurostat/web/fisheries/database' }]} />
      <p className="src">Datos revisados cada semana.</p>
    </main>
  )
}
