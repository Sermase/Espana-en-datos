import { Migas } from '../nav/Navegacion'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Activity, Building, Factory, Layers, MapPin, PieChart, Search } from 'lucide-react'
import { Barras, Carrera, LineChart, nf, type Fotograma } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaProvincias } from '../geo/MapaProvincias'
import { Gofre } from '../comun/Gofre'
import { Latido } from './Latido'
import { Curiosidades } from '../Curiosidades'
import { PROV } from '../poblacion/geo'
import { Mosaico, Tiran, COLORES, type Grupo } from './Mosaico'

type Datos = {
  fecha: string; total: [number, number][]; provincias: Record<string, [number, number][]>
  tamaño: { año: number; estratos: { n: string; v: number; ant: number | null }[] }
  sinAsalariados: Record<string, number | null>
  sociedades: { meses: string[]; creadas: (number | null)[]; disueltas: (number | null)[] }
  creadasProv: Record<string, number>
  sectores: { n: string; v: number }[]
  ipi: { meses: string[]; series: { n: string; v: (number | null)[] }[] }
  quiebras: { trimestres: string[]; altas: (number | null)[]; quiebras: (number | null)[] }
  vab?: { años: string[]; total: (number | null)[]; grupos: Grupo[] }
  tiran?: { años: string[]; sectores: { id: string; n: string; v: (number | null)[] }[]; total: (number | null)[] }
  productos?: { años: number[]; total: number; lista: { n: string; u: string; valor: (number | null)[]; cant: (number | null)[] }[] }
  ipiRamas?: { meses: string[]; series: { n: string; v: (number | null)[] }[] }
  grandes?: { id: string; n: string; v: Record<string, number> }[]
}
const SECCIONES = [
  { id: 'latido', nombre: 'Nacen y cierran', icon: Activity },
  { id: 'tamano', nombre: 'Cuántas y de qué tamaño', icon: Layers },
  { id: 'provincias', nombre: 'Por provincia', icon: MapPin },
  { id: 'produccion', nombre: 'Qué producimos', icon: PieChart },
  { id: 'industria', nombre: 'Industria y productos', icon: Factory },
  { id: 'grandes', nombre: 'Las grandes', icon: Building },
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
    <Ramas d={d} />
    <Productos d={d} />
  </div>
}

function Ramas({ d }: { d: Datos }) {
  const r = d.ipiRamas
  const [on, setOn] = useState<Set<string>>(new Set())
  if (!r) return null
  const n = r.meses.length
  // Cómo le ha ido a cada rama en diez años: media de los últimos doce meses frente a la de hace diez años
  const media = (v: (number | null)[], a: number, b: number) => { const x = v.slice(a, b).filter((y): y is number => y != null); return x.length ? x.reduce((p, q) => p + q, 0) / x.length : null }
  const cambio = r.series.map(s => ({ s, c: (() => { const a = media(s.v, n - 132, n - 120), b = media(s.v, n - 12, n); return a && b ? (b / a - 1) * 100 : null })() })).filter((x): x is { s: { n: string; v: (number | null)[] }; c: number } => x.c != null).sort((a, b) => b.c - a.c)
  const elegidas = on.size ? r.series.filter(s => on.has(s.n)) : [cambio[0].s, cambio[cambio.length - 1].s]
  const flip = (id: string) => { const x = new Set(on); x.has(id) ? x.delete(id) : x.add(id); setOn(x) }
  const COL = ['#7ee0b5', '#ff9f6e', '#3987e5', '#c98500', '#d55181', '#9085e9']
  return <Card t="Rama a rama" wide lead={<>Producción de cada rama de la industria en los últimos doce meses frente a la de hace diez años. La que más ha crecido: <b>{cambio[0].s.n.toLowerCase()}</b> ({cambio[0].c >= 0 ? '+' : ''}{nf(cambio[0].c, 0)} %); la que más ha caído, {cambio[cambio.length - 1].s.n.toLowerCase()} ({nf(cambio[cambio.length - 1].c, 0)} %). Toca ramas para comparar su evolución.</>}>
    <Barras titulo="Cambio de la producción en diez años, por rama" fmt={x => `${x >= 0 ? '+' : ''}${nf(x, 0)} %`} limite={30} items={cambio.map(({ s, c }) => ({ id: s.n, nombre: s.n, valor: Math.round(c), color: c >= 0 ? NACE : CIERRA, destacado: on.has(s.n), onClick: () => flip(s.n) }))} />
    <LineChart titulo="Índice de producción por rama" alto={240} fy={v => nf(v, 0)} fx={v => fmtMes(r.meses[v] ?? '')} fxEje={v => r.meses[v]?.slice(0, 4) ?? ''} ticksX={r.meses.map((m, i) => [m, i] as const).filter(([m]) => m.endsWith('-01') && +m.slice(0, 4) % 5 === 0).map(([, i]) => i)}
      series={elegidas.slice(0, 6).map((s, j) => ({ id: s.n, nombre: s.n, color: COL[j], datos: s.v.map((v, i) => [i, v] as [number, number]).filter(x => x[1] != null) }))} />
    <p className="nota">INE, índice de producción industrial por división (2021 = 100), corregido de calendario y estacionalidad. Sin tocar nada se ven la que más crece y la que más cae.</p>
  </Card>
}

function Produccion({ d }: { d: Datos }) {
  const t = d.tiran
  const [sel, setSel] = useState<string | null>(null)
  // Los últimos años llegan solo con los grandes sectores: el mosaico acaba en el último año con detalle
  const v = useMemo(() => { const x = d.vab; if (!x) return null
    let n = x.años.length; while (n > 1 && x.grupos.reduce((a, g) => a + g.hojas.filter(h => h.id.endsWith('_x')).reduce((b, h) => b + (h.v[n - 1] ?? 0), 0), 0) > (x.total[n - 1] ?? 0) * 0.05) n--
    return { años: x.años.slice(0, n), total: x.total.slice(0, n), grupos: x.grupos.map(g => ({ ...g, v: g.v.slice(0, n), hojas: g.hojas.map(h => ({ ...h, v: h.v.slice(0, n) })).filter(h => !h.id.endsWith('_x') || h.v.some(y => (y ?? 0) > 0)) })) } }, [d.vab])
  if (!v) return <p className="nota">Sin datos de valor añadido.</p>
  const n = v.años.length, k = n - 1
  const parte = (g: Grupo, i: number) => (g.v[i] ?? 0) / (v.total[i] ?? 1) * 100
  const cambio = v.grupos.map(g => ({ g, d: parte(g, k) - parte(g, 0) })).sort((a, b) => b.d - a.d)
  const hojas = v.grupos.flatMap(g => g.hojas.filter(h => !h.id.endsWith('_x')).map(h => ({ h, g, a: h.v[0] ?? 0, b: h.v[k] ?? 0 }))).filter(x => x.a > 300)
  const sube = [...hojas].sort((a, b) => b.b / b.a - a.b / a.a)
  const años = t ? t.años : []
  const peor = t ? t.total.reduce<number>((a, x, i) => ((x ?? 0) < (t.total[a] ?? 0) ? i : a), 0) : 0
  const tira = (i: number) => t ? [...t.sectores].sort((a, b) => (b.v[i] ?? 0) - (a.v[i] ?? 0))[0] : null
  const ultTira = t ? tira(t.años.length - 1) : null
  return <div className="graficos">
    <Card t="Lo que produce España" wide lead={<>El valor añadido de cada actividad: lo que vende menos lo que compra a otras para producir. Desde {v.años[0]}, quien más ha ganado peso es <b>{cambio[0].g.n.toLowerCase()}</b> ({cambio[0].d >= 0 ? '+' : ''}{nf(cambio[0].d, 1)} puntos) y quien más ha perdido, {cambio[cambio.length - 1].g.n.toLowerCase()} ({nf(cambio[cambio.length - 1].d, 1)}). Dale al botón y mira cómo cambia.</>}>
      <Mosaico años={v.años} grupos={v.grupos} total={v.total} />
      <p className="nota">Eurostat, cuentas nacionales por rama de actividad (64 actividades), en euros de cada año. «Inmobiliarias» incluye el alquiler que se imputa a quien vive en casa propia.</p>
    </Card>
    {t && <Card t="Quién tira del carro" wide lead={<>Lo que aporta cada sector al crecimiento cada año, en puntos. En {años[años.length - 1]} tiró sobre todo {ultTira?.n.toLowerCase()}. El peor año fue {años[peor]} ({nf(t.total[peor] ?? 0, 1)} %). Toca un año o un sector.</>}>
      <Tiran años={t.años} sectores={t.sectores} total={t.total} sel={sel} onSel={setSel} />
    </Card>}
    <Card t="Las actividades que más crecen" lead={<>Valor añadido de {v.años[k]} frente a {v.años[0]}, en euros de cada año. Multiplica por más {sube[0].h.n.toLowerCase()} (×{nf(sube[0].b / sube[0].a, 1)}).</>}>
      <Barras titulo={`Veces que se multiplica el valor añadido de ${v.años[0]} a ${v.años[k]}`} fmt={x => `×${nf(x, 1)}`} limite={12} items={sube.map(({ h, g, a, b }) => ({ id: h.id, nombre: h.n, sub: g.n === h.n ? undefined : g.n, valor: Math.round(b / a * 10) / 10, color: COLORES[v.grupos.indexOf(g) % COLORES.length] }))} />
    </Card>
    <Card t="Las que más pesan" lead={<>Valor añadido en {v.años[k]}, en miles de millones de euros.</>}>
      <Barras titulo={`Valor añadido por actividad en ${v.años[k]}`} fmt={x => `${nf(x / 1000, 1)} mil M€`} limite={12} suma items={hojas.sort((a, b) => b.b - a.b).map(({ h, g, b }) => ({ id: h.id, nombre: h.n, sub: g.n === h.n ? undefined : g.n, valor: b, color: COLORES[v.grupos.indexOf(g) % COLORES.length] }))} />
    </Card>
  </div>
}

function Productos({ d }: { d: Datos }) {
  const p = d.productos
  const [q, setQ] = useState(''), [i, setI] = useState(0)
  if (!p) return null
  const k = p.años.length - 1
  const lista = p.lista.map((x, j) => ({ x, j })).filter(({ x }) => !q || x.n.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').includes(q.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')))
  const s = p.lista[i]
  const corto = (n: string) => n.length > 70 ? n.slice(0, 68) + '…' : n
  const uni = s.u.toLowerCase()
  return <Card t="Lo que sale de las fábricas" wide lead={<>Los {nf(p.total)} productos industriales de la encuesta del INE. El que más factura en {p.años[k]}: <b>{p.lista[0].n.toLowerCase()}</b> ({nf(Math.round((p.lista[0].valor[k] ?? 0) / 1000))} millones de euros). Busca uno o toca la lista:</>}>
    <label className="buscar"><Search size={16} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Busca un producto: aceite, automóviles, vino…" aria-label="Buscar producto" /></label>
    <div className="prod-fila">
      <ul className="prod-lista">{lista.slice(0, 60).map(({ x, j }) => <li key={j}><button className={i === j ? 'is-on' : ''} onClick={() => setI(j)}><span>{corto(x.n)}</span><b>{nf(Math.round((x.valor[k] ?? 0) / 1000))} M€</b></button></li>)}{!lista.length && <li className="nota">Nada con «{q}».</li>}</ul>
      <div className="prod-ficha">
        <h3>{s.n}</h3>
        <p className="lead">{p.años[k]}: <b>{nf(Math.round((s.valor[k] ?? 0) / 1000))} millones de euros</b>{s.cant[k] != null && <>, {nf(s.cant[k]!)} {uni}</>}.{(() => { const a = s.valor.findIndex(x => x != null && x > 0); return a >= 0 && a < k ? <> En {p.años[a]}, {nf(Math.round((s.valor[a] ?? 0) / 1000))} millones.</> : null })()}</p>
        {s.cant[k] != null && s.cant[k]! > 0 && <p className="prod-precio">Sale a <b>{(() => { const pr = (s.valor[k] ?? 0) * 1000 / s.cant[k]!; return pr >= 100 ? nf(Math.round(pr)) : nf(pr, 2) })()} €</b> por {uni.replace(/as$/, 'a').replace(/des$/, 'd').replace(/kwh/, 'kWh')}, de media.</p>}
        {p.años.length > 1 && <LineChart titulo={`Valor de ${s.n}`} alto={200} fy={x => `${nf(x / 1000, 0)} M€`} fx={x => String(x)} series={[{ id: 'v', nombre: 'Valor', color: ACC, datos: p.años.map((a, j) => [a, s.valor[j]] as [number, number]).filter(x => x[1] != null) }]} />}
        {p.años.length > 1 && s.cant.filter(x => x != null).length > 1 && <LineChart titulo={`Cantidad de ${s.n}`} alto={160} fy={x => nf(x)} fx={x => String(x)} unidad={s.u} series={[{ id: 'c', nombre: 'Cantidad', color: NACE, datos: p.años.map((a, j) => [a, s.cant[j]] as [number, number]).filter(x => x[1] != null) }]} />}
        <div className="prod-peso"><i style={{ width: `${Math.min(100, (s.valor[k] ?? 0) / (p.lista[0].valor[k] ?? 1) * 100)}%` }} /></div>
        <p className="nota">Puesto {i + 1} de {nf(p.total)}. La barra compara con el producto que más factura.</p>
      </div>
    </div>
    <p className="nota">INE, Encuesta Industrial Anual de Productos: valor de la producción vendida, en euros de cada año. Algunos productos no tienen cantidad (se miden solo en euros).</p>
  </Card>
}

// Wikidata tiene los ingresos de las grandes a trozos. Si faltan las mayores de siempre, el ranking engaña:
// la sección solo se enseña cuando están casi todas.
const IMPRESCINDIBLES = ['Repsol', 'Banco Santander', 'Telefónica', 'Iberdrola', 'Inditex', 'Mercadona', 'El Corte Inglés', 'BBVA']
const grandesOk = (d: Datos | null) => !!d?.grandes && IMPRESCINDIBLES.filter(n => d.grandes!.some(e => e.n === n)).length >= 6

function Grandes({ d }: { d: Datos }) {
  const g = d.grandes
  if (!g?.length) return <div className="graficos"><Card t="Las grandes" wide><p className="nota">Wikidata no ha respondido a tiempo; se vuelve a intentar mañana.</p></Card></div>
  // Cada año, cada empresa con su último dato de como mucho tres años atrás: así la carrera no se vacía
  const años = [...new Set(g.flatMap(e => Object.keys(e.v).map(Number)))].sort((a, b) => a - b).filter(a => a >= 2000)
  const fot: Fotograma[] = años.map(a => ({ t: String(a), items: g.map(e => { const ks = Object.keys(e.v).map(Number).filter(x => x <= a && x >= a - 3); return ks.length ? { id: e.id, nombre: e.n, valor: e.v[Math.max(...ks)] } : null }).filter((x): x is { id: string; nombre: string; valor: number } => !!x) })).filter(f => f.items.length >= 5)
  const ult = fot.at(-1)!, top = [...ult.items].sort((a, b) => b.valor - a.valor)
  const decadas = [2000, 2010, 2020].map(dd => { const m = new Map<string, { n: string; v: number }>(); g.forEach(e => Object.entries(e.v).forEach(([a, v]) => { if (+a >= dd && +a < dd + 10 && v > (m.get(e.id)?.v ?? 0)) m.set(e.id, { n: e.n, v }) })); return { dd, top: [...m.values()].sort((a, b) => b.v - a.v).slice(0, 5) } }).filter(x => x.top.length)
  return <div className="graficos">
    <Card t="Las más grandes, año a año" wide lead={<>Ingresos de las mayores empresas españolas, en millones de euros. En {ult.t} encabeza <b>{top[0].nombre}</b> ({nf(top[0].valor)} M€), seguida de {top[1]?.nombre} y {top[2]?.nombre}. Toca una barra para seguirla.</>}>
      <Carrera titulo="Ingresos de las mayores empresas españolas" fotogramas={fot} top={12} fmt={v => `${nf(v)} M€`} ms={1100} unidad="Millones de euros de ingresos" />
      <p className="nota">Wikidata (CC0): solo empresas con sus ingresos anotados allí, y no todas lo tienen cada año (se mantiene el último dato hasta tres años). Ingresos del grupo en todo el mundo, no solo en España. Puede faltar alguna grande.</p>
    </Card>
    {decadas.map(x => <Card key={x.dd} t={`Los años ${String(x.dd).slice(2)}`} lead="Las cinco con más ingresos de la década (su mejor año).">
      <Barras titulo={`Mayores empresas de los años ${x.dd}`} fmt={v => `${nf(v)} M€`} limite={5} items={x.top.map(e => ({ id: e.n, nombre: e.n, valor: e.v, color: ACC }))} />
    </Card>)}
  </div>
}

/** «¿Sabías que…?» de las empresas, calculado con el DIRCE, el registro mercantil y la encuesta industrial */
function curiosidades(d: Datos) {
  const t = d.total.at(-1), pico = d.total.reduce((a, b) => b[1] > a[1] ? b : a, d.total[0])
  const est = d.tamaño.estratos, tot = est.reduce((s, e) => s + e.v, 0), sin = est.find(e => /^Sin/i.test(e.n)), grandes = est.filter(e => /1000|5000/.test(e.n)).reduce((s, e) => s + e.v, 0)
  const so = d.sociedades, n = so.creadas.length, ult12 = so.creadas.slice(n - 12).reduce<number>((s, v) => s + (v ?? 0), 0), dis12 = so.disueltas.slice(n - 12).reduce<number>((s, v) => s + (v ?? 0), 0)
  const recIdx = so.creadas.reduce<number>((bi, v, i) => (v ?? -1) > (so.creadas[bi] ?? -1) ? i : bi, 0)
  const cp = Object.entries(d.creadasProv).sort((a, b) => b[1] - a[1]), cpTot = cp.reduce((s, x) => s + x[1], 0)
  return [
    t && pico && <>Hay <b>{nf(t[1])}</b> empresas activas ({t[0]}).{pico[0] !== t[0] ? <> El máximo fue en {pico[0]}, con {nf(pico[1])}.</> : ' Es el máximo de la serie.'}</>,
    sin && tot > 0 && <><b>{nf(sin.v / tot * 100, 0)} de cada 100</b> empresas no tienen ni un asalariado (muchas son autónomos). Con más de mil trabajadores solo hay {nf(grandes)}.</>,
    ult12 > 0 && <>En los últimos doce meses se crearon <b>{nf(ult12 / 365, 0)} sociedades al día</b>, y se disolvieron {nf(dis12 / 365, 0)}.</>,
    so.creadas[recIdx] != null && <>El mes con más sociedades nuevas de la serie fue {(() => { const [a, m] = so.meses[recIdx].split('-'); return `${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+m - 1]} de ${a}` })()}, con {nf(so.creadas[recIdx]!)}.</>,
    cp.length > 3 && cpTot > 0 && <>La provincia de {PROV[cp[0][0]] ?? cp[0][0]} se lleva <b>{nf(cp[0][1] / cpTot * 100, 0)} de cada 100</b> sociedades nuevas; le sigue {PROV[cp[1][0]] ?? cp[1][0]} ({nf(cp[1][1] / cpTot * 100, 0)}).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/empresas.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'latido')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><Factory size={28} /><p>Cargando…</p></main>
  if (sec === 'grandes' && !grandesOk(d)) setSec('latido')
  const s = d.sociedades, ip = d.ipi.series.find(x => x.n === 'Total industria'), n = d.ipi.meses.length
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <Migas />
        <h1>Empresas e industria</h1>
        <p>Cuántas hay, cuántas nacen y cierran, de qué tamaño son y lo que fabricamos</p>
      </div></header>
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Empresas</span><span className="kpi-v">{nf(d.total.at(-1)![1] / 1e6, 2)} M</span><span className="kpi-d">a 1 de enero de {d.total.at(-1)![0]}</span></div>
        <div className="kpi"><span className="kpi-l">Sociedades nuevas</span><span className="kpi-v">{nf(suma(s.creadas.slice(-12)))}</span><span className="kpi-d">en los doce meses hasta {fmtMes(s.meses.at(-1)!)}</span></div>
        <div className="kpi"><span className="kpi-l">Disueltas</span><span className="kpi-v">{nf(suma(s.disueltas.slice(-12)))}</span><span className="kpi-d">en el mismo periodo</span></div>
        {ip && <div className="kpi"><span className="kpi-l">Producción industrial</span><span className="kpi-v">{nf(ip.v[n - 1] ?? 0, 1)}</span><span className="kpi-d">índice 2021 = 100, {fmtMes(d.ipi.meses[n - 1])}</span></div>}
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.filter(x => x.id !== 'grandes' || grandesOk(d)).map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'latido' && <Nacen d={d} />}
        {sec === 'tamano' && <Tamano d={d} />}
        {sec === 'provincias' && <Provincias d={d} />}
        {sec === 'produccion' && <Produccion d={d} />}
        {sec === 'industria' && <Industria d={d} />}
        {sec === 'grandes' && grandesOk(d) && <Grandes d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'INE · Directorio Central de Empresas (DIRCE), tablas 302 y 39374', u: 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736160707' },
        { n: 'INE · Sociedades mercantiles, tablas 13913, 13915, 13916 y 24463', u: 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177026' },
        { n: 'INE · Índice de producción industrial, tabla 60280', u: 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736145519' },
        { n: 'Eurostat · sts_rb_q (altas y quiebras), nama_10_a64 y nama_10_a10 (valor añadido por actividad)', u: 'https://ec.europa.eu/eurostat/web/national-accounts/database' },
        { n: 'INE · Encuesta Industrial Anual de Productos e IPI por divisiones (60282)', u: 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736143952' },
        { n: 'Wikidata · ingresos de las grandes empresas (CC0)', u: 'https://www.wikidata.org/' },
      ]} />
      <p className="src">Datos revisados cada día.</p>
    </main>
  )
}
