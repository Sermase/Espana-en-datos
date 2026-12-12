import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Pause, Play, Shield, Sprout, Trees, Mountain } from 'lucide-react'
import { Barras, LineChart, nf, useInView } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaPuntos } from '../geo/MapaPuntos'
import { Gofre } from '../comun/Gofre'
import { nombrePais } from '../mundo/MapaMundo'
import { Curiosidades } from '../Curiosidades'

type Parque = { id: string; n: string; año: number | null; ha: number; xy: [number, number] }
type Datos = {
  fecha: string; parques: Parque[]
  protegida: { tierra: { año: string; paises: { id: string; n: string; v: number }[] }; mar: { año: string; paises: { id: string; n: string; v: number }[] }; serieES: [string, number | null, number | null][] }
  bosque: { años: string[]; bosque: (number | null)[]; otra: (number | null)[] }
  suelo: { año: string; clases: { id: string; n: string }[]; regiones: { id: string; n: string; v: number[] }[] }
  aves: [string, number][]
}
const SECCIONES = [
  { id: 'parques', nombre: 'Parques nacionales', icon: Mountain },
  { id: 'suelo', nombre: 'Qué cubre el suelo', icon: Sprout },
  { id: 'bosque', nombre: 'Bosque', icon: Trees },
  { id: 'protegido', nombre: 'Territorio protegido', icon: Shield },
] as const
type Sec = (typeof SECCIONES)[number]['id']
// Paleta categórica validada para fondo oscuro, asignada por significado: bosque verde, agua azul, cultivos ocre…
const COLOR: Record<string, string> = { A00: '#e66767', B00: '#c98500', C00: '#199e70', D00: '#0ca30c', E00: '#9fd36b', F00: '#9085e9', G00: '#3987e5', H00: '#d55181' }
const pct = (v: number, d = 1) => `${nf(v, d)} %`
const ha = (v: number) => v >= 1e6 ? `${nf(v / 1e6, 2)} millones de ha` : `${nf(Math.round(v))} ha`

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

/** Los parques en el mapa, apareciendo año a año: el deslizador o el botón de reproducir los van sumando. */
function Parques({ d }: { d: Datos }) {
  const ps = d.parques
  const años = ps.map(p => p.año ?? 0).filter(Boolean)
  const a0 = Math.min(...años), a1 = Math.max(...años)
  const [año, setAño] = useState(a1), [play, setPlay] = useState(false), [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setAño(a => { if (a >= a1) { setPlay(false); return a1 } return a + 1 }), 110)
    return () => clearInterval(t)
  }, [play, a1])
  const vis = ps.filter(p => (p.año ?? 0) <= año)
  const suma = vis.reduce((a, p) => a + p.ha, 0)
  const ultimo = vis.at(-1)
  const max = Math.max(...ps.map(p => p.ha))
  const grande = [...ps].sort((a, b) => b.ha - a.ha)[0], peque = [...ps].sort((a, b) => a.ha - b.ha)[0]
  return <div className="graficos">
    <Card t="Los parques nacionales, año a año" wide lead={<>España tiene <b>{ps.length}</b> parques nacionales. Los dos primeros se declararon en {a0}; el último, {ultimo && año === a1 ? <>{ultimo.n}, en {ultimo.año}</> : <>en {a1}</>}. Dale al botón y míralos aparecer.</>}>
      <div className="reproducir">
        <button onClick={() => { if (año >= a1) setAño(a0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={a0} max={a1} value={año} onChange={e => { setPlay(false); setAño(+e.target.value) }} aria-label="Año" />
        <output>{año}</output>
      </div>
      <p className="lead" aria-live="polite">En {año}: <b>{vis.length}</b> parque{vis.length === 1 ? '' : 's'} que suman {ha(suma)}.</p>
      <MapaPuntos titulo="Parques nacionales" hasta={año} sel={sel} onSel={setSel} puntos={ps.map(p => ({ id: p.id, lon: p.xy[0], lat: p.xy[1], r: 5 + 17 * Math.sqrt(p.ha / max), color: '#7ddc8c', n: p.n, año: p.año, sub: <>{p.año ? `Declarado en ${p.año}` : 'Año sin dato'} · {ha(p.ha)}</> }))} />
      <p className="nota">El tamaño de cada círculo va con la superficie del parque. Las autovías de fondo son de referencia.</p>
    </Card>
    <Card t="Del más grande al más pequeño" lead={<>{grande.n} ocupa {ha(grande.ha)}; {peque.n}, {ha(peque.ha)}: {nf(Math.round(grande.ha / peque.ha))} veces menos. Toca uno para verlo en el mapa.</>}>
      <Barras titulo="Superficie de cada parque nacional" fmt={v => ha(v)} limite={16} items={[...ps].sort((a, b) => b.ha - a.ha).map(p => ({ id: p.id, nombre: p.n, sub: p.año ? `desde ${p.año}` : undefined, valor: Math.round(p.ha), destacado: sel === p.id, onClick: () => { setSel(p.id); setAño(a1); scrollTo({ top: 0, behavior: 'smooth' }) } }))} />
    </Card>
    <Card t="Una línea del tiempo" lead={<>Cada punto, un parque. Hubo {(() => { let g = 0, a = a0; const s = [...años].sort((x, y) => x - y); for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > g) { g = s[i] - s[i - 1]; a = s[i - 1] } return <>{g} años sin parques nuevos desde {a}</> })()}.</>}>
      <div className="linea-t" role="list" aria-label="Año de declaración de cada parque">
        <div className="lt-fila lt-ejes" aria-hidden><span />{(() => { const d0 = Math.ceil(a0 / 20) * 20; return <span className="lt-pista">{Array.from({ length: Math.floor((a1 - d0) / 20) + 1 }, (_, k) => d0 + k * 20).map(x => <em key={x} style={{ left: `${(x - a0) / (a1 - a0 || 1) * 100}%` }}>{x}</em>)}</span> })()}</div>
        {ps.map((p, i) => { const x = ((p.año ?? a1) - a0) / (a1 - a0 || 1) * 100; return (
          <button key={p.id} role="listitem" className={`lt-fila ${sel === p.id ? 'is-on' : ''}`} onClick={() => setSel(sel === p.id ? null : p.id)} aria-label={`${p.n}, ${p.año}`}>
            <span className="lt-n">{p.n}</span>
            <span className="lt-pista"><i className="lt-raya" style={{ width: `${x}%`, animationDelay: `${i * 50}ms` }} /><i className="lt-punto" style={{ left: `${x}%`, animationDelay: `${i * 50 + 300}ms` }} /><b style={x > 82 ? { right: `${100 - x}%`, marginRight: 12 } : { left: `${x}%`, marginLeft: 12 }}>{p.año}</b></span>
          </button>
        ) })}
      </div>
    </Card>
  </div>
}

function Suelo({ d }: { d: Datos }) {
  const s = d.suelo, regs = s.regiones
  const [r, setR] = useState(regs[0].id), [clase, setClase] = useState<string | null>(null)
  const reg = regs.find(x => x.id === r)!
  const partes = s.clases.map((c, i) => ({ id: c.id, n: c.n, v: reg.v[i], color: COLOR[c.id] }))
  const top = [...partes].sort((a, b) => b.v - a.v)[0]
  const ci = clase ? s.clases.findIndex(c => c.id === clase) : 2
  const cl = s.clases[ci]
  const ranking = regs.filter(x => x.id !== 'ES').map(x => ({ id: x.id, nombre: x.n.replace('Comunidad Foral de ', '').replace('Principado de ', '').replace('Comunidad de ', '').replace(/^Región de /, '').replace('Ciudad de ', ''), valor: x.v[ci], color: COLOR[cl.id], destacado: x.id === r, onClick: () => setR(x.id) })).sort((a, b) => b.valor - a.valor)
  return <div className="graficos">
    <Card t="Cien casillas de suelo" wide lead={<>De qué está cubierto el terreno de {reg.n === 'España' ? 'España' : reg.n}: cada casilla es un 1 %. Lo que más hay es <b>{top.n.toLowerCase()}</b> ({pct(top.v)}). Elige una región, toca un color.</>}>
      <div className="chips">{regs.map(x => <button key={x.id} className={x.id === r ? 'is-on' : ''} aria-pressed={x.id === r} onClick={() => setR(x.id)}>{x.n.replace('Comunidad Foral de ', '').replace('Principado de ', '').replace('Comunidad de ', '').replace(/^Región de /, '')}</button>)}</div>
      <div className="gofre-fila">
        <Gofre titulo={`Cubierta del suelo de ${reg.n}`} partes={partes} sel={clase} onSel={setClase} />
        <div className="chips col">{partes.map(p => <button key={p.id} className={clase === p.id ? 'is-on' : ''} aria-pressed={clase === p.id} onClick={() => setClase(clase === p.id ? null : p.id)} style={{ ['--c' as string]: p.color }}><i />{p.n}<b>{pct(p.v)}</b></button>)}</div>
      </div>
      <p className="nota">Encuesta LUCAS de {s.año}: miles de puntos visitados sobre el terreno. «Artificial» son edificios, carreteras y otras superficies construidas.</p>
    </Card>
    <Card t={`Dónde hay más ${cl.n.toLowerCase()}`} wide lead={<>Porcentaje del suelo de cada región cubierto de {cl.n.toLowerCase()}. Lidera {ranking[0].nombre}, con el {pct(ranking[0].valor)}; la media de España es el {pct(regs.find(x => x.id === 'ES')?.v[ci] ?? 0)}. Toca una región para ver sus cien casillas.</>}>
      <Barras titulo={`Suelo cubierto de ${cl.n.toLowerCase()} por región`} fmt={v => pct(v)} limite={19} items={ranking} />
    </Card>
  </div>
}

/** Un árbol por cada 250.000 hectáreas de bosque; al elegir otro año, los árboles brotan o desaparecen. */
function Bosque({ d }: { d: Datos }) {
  const b = d.bosque, n = b.años.length
  const [i, setI] = useState(n - 1)
  const [ref, visto] = useInView<HTMLDivElement>()
  const UNI = 250
  const arboles = Math.round((b.bosque[i] ?? 0) / UNI), max = Math.round(Math.max(...b.bosque.map(x => x ?? 0)) / UNI)
  const crece = (b.bosque[n - 1] ?? 0) - (b.bosque[0] ?? 0)
  const av = d.aves, a0 = av.find(x => x[0] === '2000'), aU = av.at(-1)
  return <div className="graficos">
    <Card t="Más bosque que en 1990" wide lead={<>España tenía {nf(Math.round(b.bosque[0]! / 1000), 1)} millones de hectáreas de bosque en {b.años[0]} y <b>{nf(Math.round(b.bosque[n - 1]! / 100) / 10, 1)} millones</b> en {b.años[n - 1]}: {nf(Math.round(crece / 100) / 10, 1)} millones más, sobre todo porque el campo abandonado se llena de árboles. Cada árbol son 250.000 hectáreas.</>}>
      <div className="chips">{b.años.map((a, j) => <button key={a} className={j === i ? 'is-on' : ''} aria-pressed={j === i} onClick={() => setI(j)}>{a}</button>)}</div>
      <div ref={ref} className="arboles" role="img" aria-label={`${arboles} árboles: ${nf(b.bosque[i] ?? 0)} miles de hectáreas de bosque en ${b.años[i]}`}>
        {Array.from({ length: max }, (_, k) => <svg key={k} viewBox="0 0 20 24" className={visto && k < arboles ? 'is-on' : ''} style={{ transitionDelay: `${(k % 40) * 15}ms` }}><path d="M10 1 L18 15 H13 L16 20 H4 L7 15 H2 Z" /><rect x="9" y="20" width="2" height="4" /></svg>)}
      </div>
      <p className="lead"><b>{nf(Math.round((b.bosque[i] ?? 0) / 100) / 10, 1)} millones de ha</b> de bosque en {b.años[i]}, más {nf(Math.round((b.otra[i] ?? 0) / 100) / 10, 1)} millones de otras tierras con árboles dispersos.</p>
      <p className="nota">Datos de la FAO recogidos por Eurostat. «Bosque»: terreno con árboles que cubren más del 10 % y miden más de 5 metros.</p>
    </Card>
    {a0 && aU && <Card t="Las aves del campo" lead={<>Índice de aves comunes ligadas a la agricultura (2000 = 100). En {aU[0]}, {nf(aU[1], 0)}: {aU[1] < 100 ? `un ${nf(100 - aU[1], 0)} % menos que en 2000` : `un ${nf(aU[1] - 100, 0)} % más que en 2000`}.</>}>
      <LineChart titulo="Índice de aves comunes del campo" alto={220} fy={v => nf(v, 0)} fx={v => String(v)} series={[{ id: 'a', nombre: 'Aves del campo', color: '#7ddc8c', datos: av.map(([t, v]) => [+t, v] as [number, number]) }]} />
      <p className="nota">Eurostat solo publica la serie de España hasta {aU[0]}.</p>
    </Card>}
    <Card t="Bosque y otras tierras arboladas" lead="Miles de hectáreas.">
      <LineChart titulo="Superficie de bosque y otras tierras arboladas" alto={220} fy={v => nf(v)} fx={v => String(v)} yMin={0} series={[
        { id: 'b', nombre: 'Bosque', color: '#199e70', datos: b.años.map((a, j) => [+a, b.bosque[j]] as [number, number]).filter(x => x[1] != null) },
        { id: 'o', nombre: 'Otras arboladas', color: '#9fd36b', datos: b.años.map((a, j) => [+a, b.otra[j]] as [number, number]).filter(x => x[1] != null) },
      ]} />
    </Card>
  </div>
}

function Protegido({ d }: { d: Datos }) {
  const [m, setM] = useState<'tierra' | 'mar'>('tierra')
  const t = d.protegida[m], es = t.paises.find(p => p.id === 'ES'), ue = t.paises.find(p => p.id === 'EU27_2020')
  const lista = t.paises.filter(p => p.id !== 'EU27_2020' && p.v > 0)
  const pos = lista.findIndex(p => p.id === 'ES') + 1
  const s = d.protegida.serieES, mar0 = s.find(x => x[2] != null), marU = [...s].reverse().find(x => x[2] != null)
  return <div className="graficos">
    <Card t="Cuánto protegemos" wide lead={<>Parte del territorio {m === 'tierra' ? 'terrestre' : 'marino'} dentro de un espacio protegido (Red Natura 2000 y espacios nacionales). España: <b>{pct(es?.v ?? 0)}</b>, puesto {pos} de {lista.length} en la UE{ue ? <>, cuya media es el {pct(ue.v)}</> : ''}.{m === 'mar' && mar0 && marU ? <> En el mar ha pasado del {pct(mar0[2]!)} en {mar0[0]} al {pct(marU[2]!)} en {marU[0]}.</> : ''}</>}>
      <div className="chips"><button className={m === 'tierra' ? 'is-on' : ''} onClick={() => setM('tierra')}>En tierra</button><button className={m === 'mar' ? 'is-on' : ''} onClick={() => setM('mar')}>En el mar</button></div>
      <Barras titulo={`Superficie ${m === 'tierra' ? 'terrestre' : 'marina'} protegida por país`} fmt={v => pct(v)} limite={30} items={lista.map(p => ({ id: p.id, nombre: nombrePais(p.id), valor: p.v, destacado: p.id === 'ES', color: p.id === 'ES' ? '#7ddc8c' : '#4b6470' }))} />
      <p className="nota">Eurostat, {t.año}. Países sin mar, fuera de la lista marina.</p>
    </Card>
  </div>
}

/** «¿Sabías que…?» de la naturaleza, calculado con los datos de la página */
function curiosidades(d: Datos) {
  const pq = [...d.parques].sort((a, b) => b.ha - a.ha), haT = d.parques.reduce((s, p) => s + p.ha, 0)
  const viejo = d.parques.filter((p): p is typeof p & { año: number } => p.año != null).sort((a, b) => a.año - b.año), nuevo = viejo.at(-1)
  const b0 = d.bosque.bosque.findIndex(v => v != null), b1 = d.bosque.bosque.length - 1
  const bo0 = d.bosque.bosque[b0], bo1 = d.bosque.bosque[b1]
  const rk = (l: { id: string; v: number }[]) => { const o = [...l].sort((a, b) => b.v - a.v), k = o.findIndex(x => x.id === 'ES'); return k < 0 ? null : { k: k + 1, de: o.length, v: o[k].v } }
  const ti = rk(d.protegida.tierra.paises), ma = rk(d.protegida.mar.paises)
  const ci = (id: string) => d.suelo.clases.findIndex(c => c.id === id)
  const art = ci('A00'), bos = ci('C00'), es = d.suelo.regiones.find(r => r.id === 'ES'), regs = d.suelo.regiones.filter(r => r.id !== 'ES' && r.id.length === 4)
  const masArt = art >= 0 ? [...regs].sort((a, b) => b.v[art] - a.v[art])[0] : null, masBos = bos >= 0 ? [...regs].sort((a, b) => b.v[bos] - a.v[bos])[0] : null
  return [
    pq.length > 1 && <>Los {pq.length} parques nacionales suman <b>{nf(haT / 100)} km²</b>. El más grande es {pq[0].n} ({nf(pq[0].ha / 100)} km²); el más pequeño, {pq.at(-1)!.n} ({nf(pq.at(-1)!.ha / 100)} km²).</>,
    viejo.length > 1 && nuevo && <>Los primeros, {viejo.filter(p => p.año === viejo[0].año).map(p => p.n).join(' y ')}, se declararon en <b>{viejo[0].año}</b>; el último, {nuevo.n}, en {nuevo.año}.</>,
    bo0 != null && bo1 != null && <>El bosque ha {bo1 > bo0 ? 'crecido' : 'menguado'} un <b>{nf(Math.abs(bo1 / bo0 - 1) * 100, 0)} %</b> desde {d.bosque.años[b0]}: {nf(Math.abs(bo1 - bo0) / 1000, 1)} millones de hectáreas {bo1 > bo0 ? 'más' : 'menos'}.</>,
    ti && <>El {nf(ti.v, 1)} % de la tierra de España está protegida: puesto {ti.k} de {ti.de} en la UE ({d.protegida.tierra.año}).{ma ? <> Del mar, el {nf(ma.v, 1)} %.</> : null}</>,
    es && art >= 0 && bos >= 0 && <>Solo el <b>{nf(es.v[art], 1)} %</b> del suelo está construido (casas, carreteras, polígonos); el bosque cubre el {nf(es.v[bos], 0)} % ({d.suelo.año}).</>,
    masArt && masBos && <>La comunidad más construida es {masArt.n} ({nf(masArt.v[art], 1)} % de su suelo); la más boscosa, {masBos.n} ({nf(masBos.v[bos], 0)} %).</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/naturaleza.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'parques')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  const kp = useMemo(() => {
    if (!d) return null
    const es = d.protegida.tierra.paises.find(p => p.id === 'ES'), n = d.bosque.años.length
    return { parques: d.parques.length, ha: d.parques.reduce((a, p) => a + p.ha, 0), prot: es?.v ?? 0, bosque: d.bosque.bosque[n - 1] ?? 0, bosqueAño: d.bosque.años[n - 1], suelo: d.suelo.regiones.find(r => r.id === 'ES')?.v[2] ?? 0 }
  }, [d])
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d || !kp) return <main className="eco boot"><Trees size={28} /><p>Cargando…</p></main>
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Naturaleza</h1>
        <p>Parques nacionales, suelo, bosque y territorio protegido</p>
      </div></header>
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Parques nacionales</span><span className="kpi-v">{kp.parques}</span><span className="kpi-d">{ha(kp.ha)}</span></div>
        <div className="kpi"><span className="kpi-l">Tierra protegida</span><span className="kpi-v">{pct(kp.prot)}</span><span className="kpi-d">del territorio, {d.protegida.tierra.año}</span></div>
        <div className="kpi"><span className="kpi-l">Bosque</span><span className="kpi-v">{nf(Math.round(kp.bosque / 100) / 10, 1)} M ha</span><span className="kpi-d">{kp.bosqueAño}</span></div>
        <div className="kpi"><span className="kpi-l">Suelo con árboles</span><span className="kpi-v">{pct(kp.suelo)}</span><span className="kpi-d">según la encuesta LUCAS {d.suelo.año}</span></div>
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'parques' && <Parques d={d} />}
        {sec === 'suelo' && <Suelo d={d} />}
        {sec === 'bosque' && <Bosque d={d} />}
        {sec === 'protegido' && <Protegido d={d} />}
      </motion.div>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Wikipedia · Parques nacionales de España (CC BY-SA 4.0)', u: 'https://es.wikipedia.org/wiki/Parques_nacionales_de_Espa%C3%B1a' },
        { n: 'Wikidata · coordenadas de cada parque (CC0)', u: 'https://www.wikidata.org/' },
        { n: 'Eurostat · env_bio4, for_area, lan_lcv_ovw (LUCAS), env_bio2', u: 'https://ec.europa.eu/eurostat/web/environment/database' },
      ]} />
      <p className="src">Datos revisados cada semana. Carreteras de fondo: Natural Earth (dominio público).</p>
    </main>
  )
}
