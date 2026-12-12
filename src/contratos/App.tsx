import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Building2, CloudRain, FileSignature, Trophy } from 'lucide-react'
import { Barras, Columnas, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { MapaProvincias } from '../geo/MapaProvincias'
import { CCAA_DE_PROV } from '../poblacion/geo'
import { Lluvia, TIPOS } from './Lluvia'
import { Curiosidades } from '../Curiosidades'

type Grupo = { id: string; nombre: string; n: number; eur: number }
type Datos = {
  fecha: string; desde: string | null; hasta: string | null; expedientes: number
  licitando: { n: number; eur: number }; adjudicados: { n: number; lotes: number; eur: number; personas: number }
  porTipo: Grupo[]; porProc: Grupo[]; porNivel: Grupo[]; porCcaa: Grupo[]; porCpv: Grupo[]
  ofertas: Record<string, number>; conOfertas: number
  marco?: { n: number; eur: number; grandes: { titulo: string; organo: string; eur: number; lotes: number; fecha: string }[] }
  empresas: { nombre: string; n: number; eur: number }[]; organos: { nombre: string; n: number; eur: number; nivel: string }[]
  grandes: { titulo: string; organo: string; eur: number; tipo: string | null; ofertas: number | null; empresa: string | null; fecha: string; ccaa: string | null }[]
  puntos: [number, number, number | null, string][]
}
const SECCIONES = [
  { id: 'lluvia', nombre: 'Lo último', icon: CloudRain },
  { id: 'que', nombre: 'Qué se compra', icon: FileSignature },
  { id: 'quien', nombre: 'Quién compra y quién gana', icon: Building2 },
  { id: 'grandes', nombre: 'Los más grandes', icon: Trophy },
] as const
type Sec = (typeof SECCIONES)[number]['id']
const ACC = '#c8b6ff'
const M = (v: number) => v >= 1e9 ? `${nf(v / 1e9, 2)} mil M€` : v >= 1e6 ? `${nf(v / 1e6, v >= 1e8 ? 0 : 1)} M€` : `${nf(v / 1e3, 0)} mil €`
const fecha = (s: string | null) => s ? new Date(s + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : '—'
const corta = (s: string | null) => s ? new Date(s + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '') : '—'
const may = (s: string) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s
const tit = (s: string) => s.length > 3 && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s
const colorTipo = (n: string) => TIPOS.find(t => t.n === n)?.c ?? (/obra/i.test(n) ? TIPOS[2].c : /servicio/i.test(n) ? TIPOS[0].c : TIPOS[3].c)

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

function LluviaSec({ d }: { d: Datos }) {
  const g = [...d.puntos].map(p => p[0]).sort((a, b) => a - b), med = g.length ? g[Math.floor(g.length / 2)] : 0
  const peq = g.filter(v => v < 100000).length, top = d.grandes.slice(0, 10).reduce((a, x) => a + x.eur, 0)
  return <div className="graficos">
    <Card t="La lluvia de contratos" wide lead={<>Entre el {fecha(d.desde)} y el {fecha(d.hasta)} se publicaron <b>{nf(d.adjudicados.n)} adjudicaciones</b> por {M(d.adjudicados.eur)} sin IVA. La mitad no llega a {M(med)}; {g.length ? Math.round(peq / g.length * 100) : 0} de cada cien, por debajo de 100.000 €. Los diez más grandes suman {d.adjudicados.eur ? Math.round(top / d.adjudicados.eur * 100) : 0} % del importe.</>}>
      <Lluvia puntos={d.puntos} />
    </Card>
    {d.marco && d.marco.n > 0 && <Card t="Acuerdos marco, aparte" lead={<>Además se adjudicaron <b>{nf(d.marco.n)} acuerdos marco</b> por {M(d.marco.eur)}. Son techos de gasto para varios años con empresas elegidas, no gasto: no entran en las demás cifras.</>}>
      <ul className="marco">{d.marco.grandes.slice(0, 4).map((g, i) => <li key={i}><b>{M(g.eur)}</b> {may(g.titulo)} <span>· {tit(g.organo ?? '')}</span></li>)}</ul>
    </Card>}
    <Card t="En plazo ahora" lead={<>Licitaciones abiertas a ofertas en lo publicado: <b>{nf(d.licitando.n)}</b>, con un presupuesto de {M(d.licitando.eur)} sin IVA.</>}>
      <p className="nota">Un expediente aparece una vez, con su último estado. Importes sin IVA.</p>
    </Card>
  </div>
}

function Que({ d }: { d: Datos }) {
  const o = d.ofertas, tot = Object.values(o).reduce((a, b) => a + b, 0), uno = tot ? Math.round(o['1'] / tot * 100) : 0
  const ab = d.porProc.find(x => /^Abierto$/.test(x.nombre)), eurT = d.adjudicados.eur || 1
  return <div className="graficos">
    <Card t="Por tipo de contrato" lead={<>{d.porTipo[0]?.nombre} se lleva el {Math.round((d.porTipo[0]?.eur ?? 0) / eurT * 100)} % del importe adjudicado.</>}>
      <Barras titulo="Importe adjudicado por tipo de contrato" fmt={M} suma items={d.porTipo.map(x => ({ id: x.id, nombre: x.nombre, sub: `${nf(x.n)} adjudicaciones`, valor: x.eur, color: colorTipo(x.nombre) }))} />
    </Card>
    <Card t="Cuántas ofertas recibe cada contrato" lead={<>En <b>{uno} de cada cien</b> lotes adjudicados se presentó una sola empresa. Con una oferta no hay con quién comparar el precio.</>}>
      <Columnas titulo="Lotes adjudicados según el número de ofertas" fmt={x => nf(x)} items={Object.entries(o).map(([k, v]) => ({ x: k === '1' ? '1 oferta' : k, valor: v, color: ACC, destacado: k === '1' }))} />
      <p className="nota">{nf(d.conOfertas)} lotes dicen cuántas ofertas recibieron.</p>
    </Card>
    <Card t="Cómo se adjudica" lead={<>{ab ? <>Por procedimiento abierto, el que deja presentarse a cualquiera, va el {Math.round(ab.eur / eurT * 100)} % del importe.</> : 'Importe adjudicado según el procedimiento.'}</>}>
      <Barras titulo="Importe adjudicado por procedimiento" fmt={M} limite={8} items={d.porProc.map(x => ({ id: x.id, nombre: x.nombre, sub: `${nf(x.n)}`, valor: x.eur, color: /negociado sin/i.test(x.nombre) ? '#e07a5f' : ACC }))} />
    </Card>
    <Card t="Qué se compra" lead={<>Por lo que se compra (código CPV), el mayor importe va a <b>{d.porCpv[0]?.nombre.toLowerCase()}</b>.</>}>
      <Barras titulo="Importe adjudicado por tipo de bien o servicio" fmt={M} limite={12} items={d.porCpv.filter(x => x.id !== 'otros').map(x => ({ id: x.id, nombre: x.nombre, valor: x.eur, color: ACC }))} />
    </Card>
  </div>
}

function Quien({ d }: { d: Datos }) {
  const [sel, setSel] = useState<string | null>(null)
  const cc = Object.fromEntries(d.porCcaa.map(x => [x.nombre, x]))
  const eurT = d.adjudicados.eur || 1, top5 = d.empresas.slice(0, 5).reduce((a, x) => a + x.eur, 0)
  return <div className="graficos">
    <Card t="Quién compra" lead={<>Por tipo de administración, según cómo se registra cada órgano en la Plataforma.</>}>
      <Barras titulo="Importe adjudicado por tipo de administración" fmt={M} limite={8} items={d.porNivel.map(x => ({ id: x.id, nombre: tit(x.nombre), sub: `${nf(x.n)}`, valor: x.eur, color: ACC }))} />
    </Card>
    <Card t="Dónde se ejecuta" lead={<>Importe adjudicado por comunidad donde se hace el contrato. {d.porCcaa[0] ? <>La primera es <b>{d.porCcaa[0].nombre}</b>.</> : null}</>}>
      <MapaProvincias grupo={c => CCAA_DE_PROV[c] ?? null} claveGrupo="ccaa" valor={c => cc[c]?.eur ?? null} fmt={M} titulo="Importe adjudicado por comunidad" color={ACC} sel={sel} onSel={setSel} nota={sel ? `${sel}: ${M(cc[sel]?.eur ?? 0)} en ${nf(cc[sel]?.n ?? 0)} adjudicaciones` : 'Toca una comunidad.'} />
      <p className="nota">Las comunidades que publican sobre todo en su propia plataforma salen con menos de lo que contratan.</p>
    </Card>
    <Card t="Los órganos que más adjudican" wide>
      <Barras titulo="Órganos de contratación por importe adjudicado" fmt={M} limite={10} items={d.organos.map((x, i) => ({ id: String(i), nombre: tit(x.nombre), sub: `${nf(x.n)} · ${tit(x.nivel)}`, valor: x.eur, color: ACC }))} />
    </Card>
    <Card t="Las empresas que más se llevan" wide lead={<>Las cinco primeras suman el {Math.round(top5 / eurT * 100)} % de lo adjudicado en el periodo. Una UTE cuenta como una empresa más.</>}>
      <Barras titulo="Empresas adjudicatarias por importe" fmt={M} limite={12} items={d.empresas.map((x, i) => ({ id: String(i), nombre: tit(x.nombre), sub: `${nf(x.n)} ${x.n === 1 ? 'lote' : 'lotes'}`, valor: x.eur, color: ACC }))} />
      <p className="nota">Solo empresas: {nf(d.adjudicados.personas)} lotes ganados por personas físicas (autónomos) no se nombran.</p>
    </Card>
  </div>
}

function Grandes({ d }: { d: Datos }) {
  const [n, setN] = useState(10)
  return <div className="graficos">
    <Card t="Los contratos más grandes del periodo" wide lead="Importe adjudicado sin IVA. Toca para ver más.">
      <ol className="grandes">
        {d.grandes.slice(0, n).map((g, i) => <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 10) * 0.04 }}>
          <span className="g-eur">{M(g.eur)}</span>
          <span className="g-tit">{may(g.titulo)}</span>
          <span className="g-meta">{tit(g.organo ?? '')}{g.empresa ? <> → <b>{tit(g.empresa)}</b></> : null}{g.ofertas ? <> · {g.ofertas} {g.ofertas === 1 ? 'oferta' : 'ofertas'}</> : null}{g.ccaa ? <> · {g.ccaa}</> : null} · {fecha(g.fecha)}</span>
        </motion.li>)}
      </ol>
      {n < d.grandes.length && <button className="mas" onClick={() => setN(d.grandes.length)}>Ver los {d.grandes.length}</button>}
    </Card>
  </div>
}

/** «¿Sabías que…?» de los contratos de la última semana, calculado con la sindicación de la Plataforma */
function curiosidades(d: Datos) {
  const eur = d.puntos.map(p => p[0]).filter(v => v > 0).sort((a, b) => a - b), tot = eur.reduce((s, v) => s + v, 0)
  const med = eur.length ? eur[Math.floor(eur.length / 2)] : null
  const top = eur.length > 20 ? eur.slice(Math.floor(eur.length * .99)).reduce((s, v) => s + v, 0) / tot : null
  const dias = d.desde && d.hasta ? Math.max(1, (Date.parse(d.hasta) - Date.parse(d.desde)) / 864e5 + 1) : null
  const una = d.conOfertas ? (d.ofertas['1'] ?? 0) / d.conOfertas : null
  const ayto = d.porNivel.find(x => /Ayuntamientos/.test(x.nombre)), nTot = d.porNivel.reduce((s, x) => s + x.n, 0), eTot = d.porNivel.reduce((s, x) => s + x.eur, 0)
  const M = (v: number) => v >= 1e9 ? `${nf(v / 1e9, 1)} mil millones de euros` : `${nf(v / 1e6, 1)} millones de euros`
  return [
    dias && <>En estos {nf(dias)} días se adjudicaron contratos por <b>{M(d.adjudicados.eur / dias)} al día</b>, sin IVA.</>,
    med != null && <>De los {nf(eur.length)} contratos adjudicados más recientes, la mitad cuesta menos de <b>{nf(med)} €</b>.</>,
    top != null && <>Entre esos mismos contratos, el 1 % más caro se lleva el <b>{nf(top * 100, 0)} %</b> del dinero.</>,
    una != null && <><b>{nf(una * 100, 0)} de cada 100</b> lotes se adjudicaron con una sola oferta: sin competencia.</>,
    ayto && nTot && eTot && <>Los ayuntamientos y entes locales firman el {nf(ayto.n / nTot * 100, 0)} % de los contratos{ayto.eur / eTot < ayto.n / nTot ? ', pero solo' : ' y'} el {nf(ayto.eur / eTot * 100, 0)} % del dinero.</>,
    d.marco && d.marco.n > 0 && <>Además se firmaron {nf(d.marco.n)} acuerdos marco con un techo de {M(d.marco.eur)}: no es gasto, es lo máximo que se podrá comprar con ellos.</>,
  ]
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/contratos.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  const h0 = location.hash.slice(1)
  const [sec, setSec] = useState<Sec>(SECCIONES.some(x => x.id === h0) ? h0 as Sec : 'lluvia')
  const go = (s: Sec) => { setSec(s); history.replaceState(null, '', `#${s}`); scrollTo({ top: 0, behavior: 'smooth' }) }
  if (err) return <main className="eco boot"><p>No se han podido cargar los datos. Vuelve a intentarlo en un rato.</p></main>
  if (!d) return <main className="eco boot"><FileSignature size={28} /><p>Cargando…</p></main>
  const o = d.ofertas, tot = Object.values(o).reduce((a, b) => a + b, 0)
  return (
    <main className="eco">
      <header className="top"><div className="brand">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Contratos públicos</h1>
        <p>Qué compran las administraciones, cómo, a quién y por cuánto, con lo publicado en los últimos días</p>
      </div></header>
      <div className="kpis">
        <div className="kpi"><span className="kpi-l">Adjudicado</span><span className="kpi-v">{M(d.adjudicados.eur)}</span><span className="kpi-d">{nf(d.adjudicados.n)} adjudicaciones</span></div>
        <div className="kpi"><span className="kpi-l">Con una sola oferta</span><span className="kpi-v">{tot ? Math.round(o['1'] / tot * 100) : 0} %</span><span className="kpi-d">de los lotes</span></div>
        <div className="kpi"><span className="kpi-l">Periodo</span><span className="kpi-v kpi-fechas">{corta(d.desde)} – {corta(d.hasta)}</span><span className="kpi-d">lo publicado</span></div>
      </div>
      <nav className="menu" aria-label="Secciones">{SECCIONES.map(x => <button key={x.id} className={sec === x.id ? 'is-on' : ''} onClick={() => go(x.id)} aria-current={sec === x.id ? 'page' : undefined}><x.icon size={17} />{x.nombre}</button>)}</nav>
      <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
        {sec === 'lluvia' && <LluviaSec d={d} />}
        {sec === 'que' && <Que d={d} />}
        {sec === 'quien' && <Quien d={d} />}
        {sec === 'grandes' && <Grandes d={d} />}
      </motion.div>
      <p className="nota aviso">Es lo publicado en la Plataforma de Contratación del Sector Público, con las plataformas autonómicas que se agregan a ella, en ese periodo: no son todos los contratos. Faltan los contratos menores y lo que algunas administraciones publican solo en su perfil. Importes sin IVA; un expediente puede tener varios lotes.</p>
      <Curiosidades titulo="¿Sabías que…?" items={curiosidades(d)} />
      <Fuentes ids={[]} pre="Fuentes" extra={[
        { n: 'Plataforma de Contratación del Sector Público · sindicación de licitaciones (ATOM)', u: 'https://contrataciondelestado.es/wps/portal/DatosAbiertos' },
      ]} />
      <p className="src">Datos revisados cada día.</p>
    </main>
  )
}
