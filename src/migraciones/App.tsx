import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { BadgeCheck, Globe2, HandHeart, MapPinned, Plane, Users, Waves } from 'lucide-react'
import { Barras, Carrera, ColApiladas, LineChart, nf, useInView, type Fotograma } from '../graficos'
import { MapaMundo, nombrePais } from '../mundo/MapaMundo'
import { MapaProvincias } from '../geo/MapaProvincias'
import { PROVINCIAS } from '../geo/provincias'
import { Fuentes } from '../Fuentes'
import { Curiosidades } from '../Curiosidades'
import { TEMAS } from '../temas'
import { Marea } from './Marea'
import { Cien } from './Cien'
import { Embudo, COL_ASILO, type PaisAsilo } from './Embudo'

const ACC = TEMAS.find(t => t.id === 'migraciones')?.color ?? '#9db8ff'
const SALE = '#ff9f6e' // quien se va: naranja suave, contrario al azul de quien llega
type Pais = { id: string; v: number }
type Flujo = { años: string[]; total: (number | null)[]; esp: (number | null)[]; año: string; paises: Pais[]; edades: { año: string; grupos: string[]; M: number[]; F: number[] } }
type Pob = { años: string[]; total: (number | null)[]; año: string; paises: Pais[] }
type Datos = {
  fecha: string; inm: Flujo; emi: Flujo; carrera: { años: string[]; paises: Record<string, number[]> }; destino?: { año: string; paises: Pais[] }
  nacim: Pob & { nativos: (number | null)[]; fuera: (number | null)[] }; ctz: Pob & { esp: (number | null)[]; extr: (number | null)[] }
  asilo: { años: string[]; sol: (number | null)[]; total: (number | null)[]; pos: (number | null)[]; rfg: (number | null)[]; sprot: (number | null)[]; hum: (number | null)[]; neg: (number | null)[]; año: string; paises: PaisAsilo[] }
  permisos: { años: string[]; FAM: (number | null)[]; EDUC: (number | null)[]; EMP: (number | null)[]; OTH: (number | null)[]; TOTAL: (number | null)[] }
  acq: { años: string[]; total: (number | null)[]; año: string; paises: Pais[] }
  provincias: { año: number; v: Record<string, { tot?: number; ext?: number; int?: number }> }; pobProv?: { año: string; v: Record<string, number> }
  pere: { año: number; años: number[]; total: number[]; paises: Pais[] }
}
const SECCIONES = [
  { id: 'flujos', nombre: 'Llegan y se van', icon: Waves },
  { id: 'mundo', nombre: 'De dónde', icon: Globe2 },
  { id: 'viven', nombre: 'Quién vive aquí', icon: Users },
  { id: 'provincias', nombre: 'Provincias', icon: MapPinned },
  { id: 'asilo', nombre: 'Asilo', icon: HandHeart },
  { id: 'papeles', nombre: 'Papeles', icon: BadgeCheck },
  { id: 'fuera', nombre: 'Españoles fuera', icon: Plane },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const est = (c: string) => <a href={`https://ec.europa.eu/eurostat/databrowser/view/${c}/default/table?lang=es`} target="_blank" rel="noopener noreferrer">Eurostat, {c}</a>
const ine = (t: number) => <a href={`https://www.ine.es/jaxiT3/Tabla.htm?t=${t}`} target="_blank" rel="noopener noreferrer">INE, tabla {t}</a>
const mil = (v: number) => (Math.abs(v) >= 1e6 ? `${nf(v / 1e6, 2)} M` : nf(v))
const sumaN = (a: (number | null)[]) => a.reduce<number>((t, v) => t + (v ?? 0), 0)
const ult = <T,>(a: T[]) => a[a.length - 1]

function Card({ t, lead, children, wide, fuente }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean; fuente?: ReactNode }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}{fuente && <p className="fuente">{fuente}</p>}</section>
}

/** Mariposa de edades: a la izquierda quienes se van, a la derecha quienes llegan, por tramos de cinco años. */
function Mariposa({ inm, emi }: { inm: Flujo['edades']; emi: Flujo['edades'] }) {
  const [ref, visto] = useInView<HTMLDivElement>()
  const l = inm.grupos.map((_, k) => inm.M[k] + inm.F[k]), s = emi.grupos.map((_, k) => emi.M[k] + emi.F[k])
  const max = Math.max(...l, ...s, 1)
  const et = (g: string) => g === 'Y_LT5' ? '0-4' : g === 'Y_GE85' ? '85+' : g.slice(1).replace('-', '–')
  const tl = sumaN(l), ts = sumaN(s)
  const joven = (a: number[], t: number) => a.slice(3, 8).reduce((x, y) => x + y, 0) / t // 15 a 39
  return (
    <div className="mariposa" ref={ref}>
      <div className="mp-cab"><span style={{ color: SALE }}>◀ Se van ({nf(ts)})</span><span>Edad</span><span style={{ color: ACC }}>Llegan ({nf(tl)}) ▶</span></div>
      {[...inm.grupos].reverse().map((g, r) => { const k = inm.grupos.length - 1 - r; return (
        <div key={g} className="mp-fila">
          <div className="mp-izq"><motion.i style={{ background: SALE }} initial={{ width: 0 }} animate={{ width: visto ? `${(s[k] / max) * 100}%` : 0 }} transition={{ duration: .7, delay: r * .025 }} title={`${nf(s[k])}`} /></div>
          <span className="mp-g">{et(g)}</span>
          <div className="mp-der"><motion.i style={{ background: ACC }} initial={{ width: 0 }} animate={{ width: visto ? `${(l[k] / max) * 100}%` : 0 }} transition={{ duration: .7, delay: r * .025 }} title={`${nf(l[k])}`} /></div>
        </div>) })}
      <p className="nota">Entre los 15 y los 39 años está el {nf(joven(l, tl) * 100, 0)} % de quienes llegan y el {nf(joven(s, ts) * 100, 0)} % de quienes se van. Año {inm.año}.</p>
    </div>
  )
}

function Flujos({ d, go }: { d: Datos; go: (s: Sec) => void }) {
  const i = d.inm, e = d.emi, k = i.años.length - 1, ke = e.años.indexOf(i.años[k])
  const saldo = (i.total[k] ?? 0) - (e.total[ke] ?? 0)
  const neg = i.años.filter((a, j) => (i.total[j] ?? 0) < (e.total[e.años.indexOf(a)] ?? 0))
  const fot: Fotograma[] = d.carrera.años.map((t, j) => ({ t, items: Object.entries(d.carrera.paises).map(([id, v]) => ({ id, nombre: nombrePais(id), valor: v[j] })) }))
  const top = i.paises.filter(p => p.id !== 'ES')[0]
  return <div className="graficos">
    <Card t="La marea" wide lead={<>En {i.años[k]} llegaron a vivir a España <b>{nf(i.total[k] ?? 0)}</b> personas y se fueron <b>{nf(e.total[ke] ?? 0)}</b>: un saldo de <b>{saldo > 0 ? '+' : ''}{nf(saldo)}</b>.{neg.length > 0 && <> Entre {neg[0]} y {ult(neg)} se fueron más de los que llegaron: fueron los años de la crisis.</>}</>} fuente={<>{est('migr_imm1ctz')} y {est('migr_emi1ctz')}</>}>
      <Marea años={i.años} llegan={i.total} seVan={e.años.length ? i.años.map(a => e.total[e.años.indexOf(a)] ?? null) : []} color={ACC} salida={SALE} />
    </Card>
    <Card t="La carrera de las nacionalidades" wide lead={<>Nacionalidades de quienes llegan, año a año. {top && <>En {i.año} la primera fue <b>{nombrePais(top.id)}</b> ({nf(top.v)}), </>}seguida de {i.paises.filter(p => p.id !== 'ES').slice(1, 3).map(p => nombrePais(p.id)).join(' y ')}. Los españoles que vuelven ({nf(i.esp[k] ?? 0)}) no entran en la carrera.</>} fuente={est('migr_imm1ctz')}>
      <Carrera fotogramas={fot} top={10} fmt={v => nf(v)} titulo="Inmigración por nacionalidad" ms={1100} unidad="personas que llegan" />
    </Card>
    <Card t="Quién llega y quién se va, por edad" lead="Llegan sobre todo adultos jóvenes en edad de trabajar, y también se van jóvenes: es una población que se mueve.">
      <Mariposa inm={i.edades} emi={e.edades} />
    </Card>
    <Card t="Españoles que se van y que vuelven" lead={<>Dentro de esas cifras hay españoles: en {i.años[k]} volvieron {nf(i.esp[k] ?? 0)} y se marcharon {nf(e.esp[ke] ?? 0)}. <button className="enlace" onClick={() => go('fuera')}>Ver los que viven fuera ›</button></>}>
      <LineChart titulo="Españoles que llegan y que se van" alto={220} fy={v => nf(v)} fx={v => String(v)} series={[{ id: 'v', nombre: 'Vuelven', color: ACC, datos: i.años.map((a, j) => [+a, i.esp[j] ?? 0] as [number, number]) }, { id: 's', nombre: 'Se van', color: SALE, datos: e.años.map((a, j) => [+a, e.esp[j] ?? 0] as [number, number]) }]} />
    </Card>
  </div>
}

function Mundo({ d }: { d: Datos }) {
  const OPC = [
    { id: 'llegan', n: 'Llegan', t: `Nacionalidad de quienes llegaron en ${d.inm.año}`, p: d.inm.paises.filter(p => p.id !== 'ES'), s: 'entra' as const, f: est('migr_imm1ctz') },
    ...(d.destino ? [{ id: 'van', n: 'Se van a', t: `País al que se fueron en ${d.destino.año}`, p: d.destino.paises, s: 'sale' as const, f: est('migr_emi3nxt') }] : []),
    { id: 'nacidos', n: 'Nacieron en', t: `País de nacimiento de quienes viven en España (${d.nacim.año})`, p: d.nacim.paises, s: 'entra' as const, f: est('migr_pop3ctb') },
  ]
  const [op, setOp] = useState(OPC[0].id), [sel, setSel] = useState<string | null>(null)
  const o = OPC.find(x => x.id === op)!
  const tot = sumaN(o.p.map(p => p.v)), top5 = sumaN(o.p.slice(0, 5).map(p => p.v))
  const cont = (pre: RegExp) => sumaN(o.p.filter(p => pre.test(p.id)).map(p => p.v))
  const LATAM = /^(AR|BO|BR|CL|CO|CR|CU|DO|EC|GT|HN|MX|NI|PA|PE|PY|SV|UY|VE)$/
  return <div className="graficos">
    <Card t="El mapa de los flujos" wide lead={<>{o.t}. Los cinco primeros países suman el <b>{nf(top5 / tot * 100, 0)} %</b>; Latinoamérica, el {nf(cont(LATAM) / tot * 100, 0)} %. Toca un país para ver su cifra.</>} fuente={o.f}>
      <div className="modo" role="radiogroup" aria-label="Qué ver">{OPC.map(x => <button key={x.id} role="radio" aria-checked={op === x.id} className={op === x.id ? 'is-on' : ''} onClick={() => { setOp(x.id); setSel(null) }}>{x.n}</button>)}</div>
      <MapaMundo datos={o.p.map(p => ({ pais: p.id, valor: p.v }))} color={o.s === 'sale' ? SALE : ACC} fmt={v => nf(v)} titulo={o.t} rutas={12} sentido={o.s} sel={sel} onSel={setSel} />
    </Card>
    <Card t="Los primeros países" lead={sel ? <>{nombrePais(sel)}: <b>{nf(o.p.find(p => p.id === sel)?.v ?? 0)}</b> personas.</> : 'Los veinte primeros.'}>
      <Barras titulo={o.t} fmt={v => nf(v)} limite={20} suma items={o.p.slice(0, 20).map(p => ({ id: p.id, nombre: nombrePais(p.id), valor: p.v, color: o.s === 'sale' ? SALE : ACC, destacado: p.id === sel, onClick: () => setSel(p.id) }))} />
    </Card>
  </div>
}

function Viven({ d }: { d: Datos }) {
  const n = d.nacim, c = d.ctz
  const pctF = (ult(n.fuera) ?? 0) / (ult(n.total) ?? 1) * 100, pctE = (ult(c.extr) ?? 0) / (ult(c.total) ?? 1) * 100
  const j02 = n.años.indexOf('2002')
  const serie = (a: (number | null)[], t: (number | null)[], años: string[]) => años.map((x, j) => [+x, a[j] != null && t[j] ? (a[j]! / t[j]!) * 100 : NaN] as [number, number]).filter(p => !isNaN(p[1]))
  return <div className="graficos">
    <Card t="España en 100 personas" wide lead={<>A 1 de enero de {n.año}, <b>{nf(pctF, 1)} de cada 100</b> personas que viven en España nacieron en otro país ({mil(ult(n.fuera) ?? 0)}). {j02 >= 0 && n.fuera[j02] && <>En 2002 eran {nf((n.fuera[j02]! / n.total[j02]!) * 100, 1)}.</>}</>} fuente={est('migr_pop3ctb')}>
      <Cien pct={pctF} color={ACC} etiqueta="Nacidas en otro país" resto="Nacidas en España" />
    </Card>
    <Card t="Nacer fuera no es ser extranjero" lead={<>Hoy tienen nacionalidad extranjera {nf(pctE, 1)} de cada 100 residentes: menos que los nacidos fuera. La diferencia son, sobre todo, personas que se han hecho españolas y españoles nacidos en otro país.</>} fuente={<>{est('migr_pop3ctb')} y {est('migr_pop1ctz')}</>}>
      <LineChart titulo="Porcentaje de la población" alto={230} fy={v => `${nf(v, 0)} %`} fx={v => String(v)} unidad="% de la población" series={[{ id: 'f', nombre: 'Nacidos fuera', color: ACC, datos: serie(n.fuera, n.total, n.años) }, { id: 'e', nombre: 'Nacionalidad extranjera', color: '#d55181', datos: serie(c.extr, c.total, c.años) }]} />
    </Card>
    <Card t="Por nacionalidad" lead={<>Nacionalidades extranjeras con más residentes en {c.año}: {c.paises.slice(0, 3).map(p => nombrePais(p.id)).join(', ')}.</>} fuente={est('migr_pop1ctz')}>
      <Barras titulo="Residentes por nacionalidad" fmt={v => nf(v)} limite={15} items={c.paises.slice(0, 15).map(p => ({ id: p.id, nombre: nombrePais(p.id), valor: p.v, color: ACC }))} />
    </Card>
  </div>
}

function Provincias({ d }: { d: Datos }) {
  const [k, setK] = useState<'ext' | 'int'>('ext'), [sel, setSel] = useState<string | null>(null)
  const pob = d.pobProv?.v ?? {}
  const val = (c: string) => { const x = d.provincias.v[c]?.[k]; return x != null && pob[c] ? (x / pob[c]) * 1000 : null }
  const filas = Object.keys(d.provincias.v).map(c => ({ c, n: PROVINCIAS.features.find(f => f.properties.id === c)?.properties.n ?? c, v: val(c) })).filter((f): f is { c: string; n: string; v: number } => f.v != null).sort((a, b) => b.v - a.v)
  const s = sel ? filas.find(f => f.c === sel) : null
  const neg = filas.filter(f => f.v < 0)
  return <div className="graficos">
    <Card t="Dónde se queda la gente" wide lead={<>{k === 'ext' ? 'Saldo con el extranjero' : 'Saldo con el resto de España'} en {d.provincias.año}, por cada mil habitantes. {filas[0] && <>Más ganancia: <b>{filas[0].n}</b> ({nf(filas[0].v, 1)} ‰). </>}{k === 'int' ? (neg.length ? <>Pierden población hacia otras provincias {neg.length} de {filas.length}; la que más, {ult(neg).n} ({nf(ult(neg).v, 1)} ‰).</> : null) : (neg.length ? <>Solo {neg.length} {neg.length === 1 ? 'pierde' : 'pierden'} gente hacia el extranjero.</> : <>Todas ganan población desde el extranjero.</>)}</>} fuente={<>{ine(69764)}; población de {est('demo_r_pjanaggr3')}</>}>
      <div className="modo" role="radiogroup" aria-label="Qué saldo">{([['ext', 'Con el extranjero'], ['int', 'Con otras provincias']] as const).map(([m, t]) => <button key={m} role="radio" aria-checked={k === m} className={k === m ? 'is-on' : ''} onClick={() => setK(m)}>{t}</button>)}</div>
      <MapaProvincias valor={val} fmt={v => `${v > 0 ? '+' : ''}${nf(v, 1)} ‰`} titulo="Saldo migratorio por cada mil habitantes" color={ACC} divergente={[SALE, ACC]} sel={sel} onSel={setSel} nota="Azul: llega más gente de la que se va. Naranja: se va más de la que llega." />
    </Card>
    {s && <Card t={s.n} lead={<>Saldo con el extranjero: {nf(d.provincias.v[s.c].ext ?? 0)} personas; con otras provincias: {nf(d.provincias.v[s.c].int ?? 0)}. En total, {nf(d.provincias.v[s.c].tot ?? 0)}.</>}><p className="nota">Por cada mil habitantes: {nf(s.v, 1)} ‰ ({k === 'ext' ? 'extranjero' : 'resto de España'}).</p></Card>}
    <Card t="Ranking" lead="Por cada mil habitantes.">
      <Barras titulo="Saldo migratorio por provincia" fmt={v => `${v > 0 ? '+' : ''}${nf(v, 1)}`} limite={52} unidad="‰" items={filas.map(f => ({ id: f.c, nombre: f.n, valor: f.v, color: f.v < 0 ? SALE : ACC, destacado: f.c === sel, onClick: () => setSel(f.c) }))} />
    </Card>
  </div>
}

function Asilo({ d }: { d: Datos }) {
  const a = d.asilo, k = a.años.indexOf(a.año), ks = a.años.length - 1
  const top = a.paises[0]
  const tasa = (a.pos[k] ?? 0) / (a.total[k] || 1) * 100
  const max = a.años.reduce((m, _y, j) => ((a.sol[j] ?? 0) > (a.sol[m] ?? 0) ? j : m), 0)
  return <div className="graficos">
    <Card t="Quién pide asilo y qué se le responde" wide lead={<>En {a.años[ks]} pidieron protección internacional en España <b>{nf(a.sol[ks] ?? 0)}</b> personas{a.años[ks] !== a.años[max] ? <> (el récord fue {a.años[max]}, con {nf(a.sol[max] ?? 0)})</> : ' (récord)'}. De las resoluciones de {a.año}, el <b>{nf(tasa, 0)} %</b> fueron favorables. {top && <>La primera nacionalidad es {nombrePais(top.id)}{top.hum > top.rfg + top.sprot ? ', y casi todo lo que se le concede es por razones humanitarias, no el estatuto de refugiado' : ''}.</>}</>} fuente={<>{est('migr_asyappctza')} y {est('migr_asydcfsta')}</>}>
      <Embudo paises={a.paises} color={ACC} />
    </Card>
    <Card t="Cómo se resuelve, año a año" lead="Resoluciones en primera instancia por tipo.">
      <ColApiladas titulo="Resoluciones de asilo por tipo" xs={a.años} cadaX={2} fy={v => nf(v)} unidad="resoluciones" alto={240} tramos={[
        { id: 'rfg', nombre: 'Estatuto de refugiado', color: COL_ASILO.rfg, v: a.rfg.map(v => v ?? 0) },
        { id: 'sprot', nombre: 'Protección subsidiaria', color: COL_ASILO.sprot, v: a.sprot.map(v => v ?? 0) },
        { id: 'hum', nombre: 'Razones humanitarias', color: COL_ASILO.hum, v: a.hum.map(v => v ?? 0) },
        { id: 'neg', nombre: 'Denegadas', color: COL_ASILO.neg, v: a.neg.map(v => v ?? 0) },
      ]} />
    </Card>
    <Card t="Solicitudes" lead="Personas que piden protección internacional cada año.">
      <LineChart titulo="Solicitudes de asilo" alto={220} fy={v => nf(v)} fx={v => String(v)} series={[{ id: 's', nombre: 'Solicitudes', color: ACC, datos: a.años.map((y, j) => [+y, a.sol[j] ?? 0] as [number, number]) }]} />
    </Card>
  </div>
}

function Papeles({ d }: { d: Datos }) {
  const p = d.permisos, k = p.años.length - 1, q = d.acq, kq = q.años.length - 1
  const motivo = [['FAM', 'Familia'], ['EMP', 'Trabajo'], ['EDUC', 'Estudios'], ['OTH', 'Otros']] as const
  const mayor = motivo.reduce((m, x) => ((p[x[0]][k] ?? 0) > (p[m[0]][k] ?? 0) ? x : m))
  const maxQ = q.años.reduce((m, _y, j) => ((q.total[j] ?? 0) > (q.total[m] ?? 0) ? j : m), 0)
  return <div className="graficos">
    <Card t="Primeros permisos de residencia" wide lead={<>En {p.años[k]} se dieron <b>{nf(p.TOTAL[k] ?? 0)}</b> primeros permisos a personas de fuera de la UE. El motivo más frecuente: <b>{mayor[1].toLowerCase()}</b> ({nf((p[mayor[0]][k] ?? 0) / (p.TOTAL[k] || 1) * 100, 0)} %).</>} fuente={est('migr_resfirst')}>
      <ColApiladas titulo="Primeros permisos de residencia por motivo" xs={p.años} cadaX={2} fy={v => nf(v)} unidad="permisos" alto={240} tramos={motivo.map(([c, n], j) => ({ id: c, nombre: n, color: ['#9db8ff', '#c98500', '#199e70', '#5a6b74'][j], v: p[c].map(v => v ?? 0) }))} />
    </Card>
    <Card t="Nuevos españoles" lead={<>En {q.años[kq]} obtuvieron la nacionalidad española <b>{nf(q.total[kq] ?? 0)}</b> personas{maxQ !== kq ? <>; el récord fue {q.años[maxQ]} ({nf(q.total[maxQ] ?? 0)})</> : ', un récord'}. Por nacionalidad anterior:</>} fuente={est('migr_acq')}>
      <Barras titulo="Nacionalizaciones por nacionalidad anterior" fmt={v => nf(v)} limite={12} suma items={q.paises.slice(0, 12).map(x => ({ id: x.id, nombre: nombrePais(x.id), valor: x.v, color: ACC }))} />
    </Card>
    <Card t="Nacionalizaciones cada año">
      <LineChart titulo="Personas que obtienen la nacionalidad española" alto={220} fy={v => nf(v)} fx={v => String(v)} series={[{ id: 'q', nombre: 'Nacionalizaciones', color: ACC, datos: q.años.map((y, j) => [+y, q.total[j] ?? 0] as [number, number]) }]} />
    </Card>
  </div>
}

function Fuera({ d }: { d: Datos }) {
  const p = d.pere, [sel, setSel] = useState<string | null>(null)
  const j = p.años.indexOf(2009), k = p.años.length - 1
  return <div className="graficos">
    <Card t="Los españoles que viven fuera" wide lead={<>A 1 de enero de {p.año} había <b>{mil(p.total[k] ?? 0)}</b> españoles inscritos como residentes en el extranjero{j >= 0 ? <>, {nf(p.total[k] / p.total[j], 1)} veces más que en 2009</> : ''}. El primer país es {nombrePais(p.paises[0]?.id ?? '')}: muchos son hijos y nietos de emigrantes que tienen también la nacionalidad española.</>} fuente={ine(79676)}>
      <MapaMundo datos={p.paises.map(x => ({ pais: x.id, valor: x.v }))} color={SALE} fmt={v => nf(v)} titulo="Españoles residentes en cada país" rutas={12} sentido="sale" sel={sel} onSel={setSel} />
    </Card>
    <Card t="Dónde viven" lead={sel ? <>{nombrePais(sel)}: <b>{nf(p.paises.find(x => x.id === sel)?.v ?? 0)}</b> españoles.</> : 'Los veinte países con más españoles.'}>
      <Barras titulo="Españoles residentes por país" fmt={v => nf(v)} limite={20} suma items={p.paises.slice(0, 20).map(x => ({ id: x.id, nombre: nombrePais(x.id), valor: x.v, color: SALE, destacado: x.id === sel, onClick: () => setSel(x.id) }))} />
    </Card>
    <Card t="Cada año, más">
      <LineChart titulo="Españoles residentes en el extranjero" alto={220} fy={v => mil(v)} fx={v => String(v)} series={[{ id: 'p', nombre: 'Españoles fuera', color: SALE, datos: p.años.map((y, i) => [y, p.total[i]] as [number, number]) }]} />
      <p className="nota">Padrón de Españoles Residentes en el Extranjero: cuenta a quien se inscribe en un consulado, no a todos los que viven fuera.</p>
    </Card>
  </div>
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/migraciones.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const init = location.hash.slice(1) as Sec
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === init) ? init : 'flujos')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  const curi = useMemo(() => {
    if (!d) return []
    const i = d.inm, k = i.años.length - 1, n = d.nacim
    const co = i.paises.find(p => p.id === 'CO'), j21 = i.años.indexOf('2021')
    const ua = d.carrera.paises.UA, kua = d.carrera.años.indexOf('2022')
    return [
      <>Cada día de {i.años[k]} llegaron de media a vivir a España unas <b>{nf((i.total[k] ?? 0) / 365, 0)}</b> personas y se fueron {nf((d.emi.total[d.emi.años.indexOf(i.años[k])] ?? 0) / 365, 0)}.</>,
      co && j21 >= 0 && <>Desde {i.años[j21]}, la llegada de colombianos se ha multiplicado por {nf(co.v / (d.carrera.paises.CO?.[d.carrera.años.indexOf('2021')] || co.v), 1)}.</>,
      ua && kua > 0 && ua[kua] > ua[kua - 1] * 3 && <>En 2022, por la guerra, llegaron <b>{nf(ua[kua])}</b> ucranianos: {nf(ua[kua] / ua[kua - 1], 0)} veces más que el año anterior.</>,
      n && <>De cada 100 residentes nacidos fuera, {nf((n.paises.slice(0, 1)[0]?.v ?? 0) / (ult(n.fuera) || 1) * 100, 0)} nacieron en {nombrePais(n.paises[0]?.id ?? '')}.</>,
    ]
  }, [d])
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Waves size={28} /><p>Cargando las migraciones…</p></main>
  return (
    <main className="eco">
      <header className="top">
        <div className="brand">
          <a className="home-link" href="../index.html">España en datos</a>
          <h1>Migraciones</h1>
          <p>Quién llega a España, quién se va y de dónde es cada uno · Eurostat e INE</p>
        </div>
      </header>
      <nav className="menu" aria-label="Secciones">
        {SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}
      </nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'flujos' && <Flujos d={d} go={go} />}
        {sec === 'mundo' && <Mundo d={d} />}
        {sec === 'viven' && <Viven d={d} />}
        {sec === 'provincias' && <Provincias d={d} />}
        {sec === 'asilo' && <Asilo d={d} />}
        {sec === 'papeles' && <Papeles d={d} />}
        {sec === 'fuera' && <Fuera d={d} />}
      </motion.div>
      {sec === 'flujos' && <Curiosidades titulo="¿Sabías que…?" items={curi} />}
      <Fuentes ids={[]} extra={[
        { n: 'Eurostat · Inmigración y emigración por nacionalidad (migr_imm1ctz, migr_emi1ctz, migr_emi3nxt)', u: 'https://ec.europa.eu/eurostat/web/migration-asylum/international-migration-citizenship/database' },
        { n: 'Eurostat · Población por país de nacimiento y nacionalidad (migr_pop3ctb, migr_pop1ctz)', u: 'https://ec.europa.eu/eurostat/databrowser/view/migr_pop3ctb/default/table?lang=es' },
        { n: 'Eurostat · Asilo (migr_asyappctza, migr_asydcfsta)', u: 'https://ec.europa.eu/eurostat/web/migration-asylum/asylum/database' },
        { n: 'Eurostat · Permisos de residencia y nacionalizaciones (migr_resfirst, migr_acq)', u: 'https://ec.europa.eu/eurostat/databrowser/view/migr_resfirst/default/table?lang=es' },
        { n: 'INE · Estadística de Migraciones y Cambios de Residencia (saldos por provincia)', u: 'https://www.ine.es/jaxiT3/Tabla.htm?t=69764' },
        { n: 'INE · Padrón de Españoles Residentes en el Extranjero', u: 'https://www.ine.es/jaxiT3/Tabla.htm?t=79676' },
      ]} />
      <p className="src">Datos descargados cada semana. Eurostat publica la migración anual con un año y medio de retraso; las cifras de llegadas y salidas cuentan cambios de residencia registrados, no viajes ni estancias cortas. Sin fuente abierta y estable para las llegadas irregulares por costa (el Ministerio del Interior las publica en PDF): no se muestran.</p>
    </main>
  )
}
