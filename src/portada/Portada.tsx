import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { CalendarDays, CalendarHeart, Calculator, LocateFixed, Sun, Radar, Fish, ArrowDown, ArrowUpRight, Building2, Car, ChevronDown, Cpu, Droplets, Factory, FlaskConical, Fuel, GraduationCap, HandCoins, HandHeart, HeartPulse, Hourglass, House, TreePine, Vote, Landmark, Luggage, Mountain, Plane, PiggyBank, Radio, Receipt, Route, Scale, ScrollText, ShieldCheck, Ship, ShoppingBasket, Thermometer, TrainFront, TrendingUp, Trophy, Users, Wheat, Wind, Zap, type LucideIcon } from 'lucide-react'
import resumen from '../resumen.json'
import { useEffect, useState, type CSSProperties } from 'react'
import { CountUp } from '../graficos/CountUp'
import { useInView } from '../graficos/util'
import { AREAS, TEMAS, type AreaId, type Tema } from '../temas'
import { A } from '../Fuentes'
import { Hero } from './Hero'
import { Instalar } from './Instalar'
import { Micro } from './Micro'

const fecha = new Date(resumen.agua.fecha + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
const reserva = (resumen.agua.a / resumen.agua.c) * 100


/** Los datos clave de cada tema, para verlos de un vistazo sin entrar. Salen de src/resumen.json, que escriben los robots. */
export function cifras(id: string): { n: number; f: (v: number) => string; l: string }[] {
  const r = R[id] as Record<string, unknown> | undefined
  if (!r) return []
  const par = (k: string) => (r[k] as [string, number] | undefined)?.[1] ?? 0
  const pct = (d = 1, signo = false) => (v: number) => `${signo && v > 0 ? '+' : ''}${es(v, d)} %`
  const eur = (d = 3) => (v: number) => `${es(v, d)} €`
  const ent = (v: number) => es(v, 0)
  switch (id) {
    case 'agua': return [{ n: reserva, f: pct(1), l: 'llenos los embalses' }, { n: Number(r.a) / 1000, f: v => `${es(v, 1)} mil hm³`, l: 'de agua guardada' }]
    case 'gasolineras': return [{ n: Number(r.g95), f: eur(), l: 'gasolina 95, mediana' }, { n: Number(r.dsl), f: eur(), l: 'diésel' }, { n: Number(r.n), f: ent, l: 'gasolineras' }]
    case 'energia': return [{ n: Number(r.ren), f: pct(0), l: 'renovable ayer' }, { n: Number(r.pvpc), f: eur(), l: 'kWh hoy, tarifa regulada' }]
    case 'economia': return [{ n: par('pib'), f: pct(1, true), l: 'crece el PIB' }, { n: par('ipc'), f: pct(1), l: 'inflación' }, { n: par('paro'), f: pct(1), l: 'paro' }]
    case 'comercio': return [{ n: Number(r.exp), f: ent, l: `mil M€ vendidos en ${r.año}` }, { n: Number(r.exp) - Number(r.imp), f: v => es(v, 1), l: 'mil M€ de saldo' }]
    case 'vivienda': return [{ n: par('ipv_a'), f: pct(1, true), l: 'sube el precio en un año' }, { n: Number(r.compraventas), f: ent, l: 'casas vendidas en 12 meses' }]
    case 'cuentas': return [{ n: (Number(r.gasto) / Number(r.pib)) * 100, f: pct(1), l: `del PIB gastan las administraciones (${r.año})` }, { n: (Number(r.ingreso) - Number(r.gasto)) / Number(r.pib) * 100, f: pct(1), l: Number(r.ingreso) < Number(r.gasto) ? 'déficit' : 'superávit' }]
    case 'subvenciones': return [{ n: Number(r.imp) / 1e9, f: v => `${es(v, 1)} mil M€`, l: 'en ayudas, últimos 12 meses' }, { n: Number(r.n) / 1e6, f: v => `${es(v, 1)} M`, l: 'concesiones' }]
    case 'impuestos': return [{ n: Number(r.total12) / 1000, f: v => `${es(v, 1)} mil M€`, l: 'recaudados en 12 meses' }, { n: Number(r.var), f: pct(1, true), l: 'en un año' }]
    case 'sanidad': return [{ n: Number(r.vida), f: v => `${es(v, 1)} años`, l: `de esperanza de vida (${r.año})` }, ...(r.muertes ? [{ n: Number(r.muertes), f: ent, l: `muertes en una semana, ${es(Math.abs(Number(r.muertes) / Number(r.media) - 1) * 100, 0)} % ${Number(r.muertes) >= Number(r.media) ? 'más' : 'menos'} de lo normal` }] : [])]
    case 'turismo': return [{ n: Number(r.turistas) / 1e6, f: v => `${es(v, 1)} M`, l: `turistas internacionales en ${r.año}` }, ...(r.gasto ? [{ n: Number(r.gasto) / 1000, f: (v: number) => `${es(v, 1)} mil M€`, l: 'de gasto' }] : [])]
    case 'igualdad': return [{ n: Number(r.brecha), f: v => `${es(v, 1)} %`, l: `brecha salarial por hora, ${r.año}` }, { n: Number(r.ue), f: v => `${es(v, 1)} %`, l: 'media de la UE' }]
    case 'coches': return [{ n: Number(r.nuevos), f: v => es(v, 0), l: 'turismos nuevos en 12 meses' }, { n: Number(r.enchufables), f: v => `${es(v, 1)} %`, l: 'eléctricos o enchufables' }]
    case 'hogares': return [{ n: Number(r.gasto), f: v => `${es(v, 0)} €`, l: `gasto medio por hogar en ${r.año}` }, { n: Number(r.ahorro), f: v => `${es(v, 1)} %`, l: `tasa de ahorro en ${r.añoAhorro}` }]
    case 'migraciones': return [{ n: Number(r.inm) / 1e6, f: v => `${es(v, 2)} M`, l: `personas llegaron a vivir a España en ${r.año}` }, { n: Number(r.fueraPct), f: pct(1), l: `de residentes nacidos fuera (${r.fueraAño})` }]
    case 'naturaleza': return [{ n: Number(r.parques), f: ent, l: 'parques nacionales' }, { n: Number(r.protegidaPct), f: pct(1), l: 'de la tierra protegida' }]
    case 'cultura': return [{ n: Number(r.unesco), f: ent, l: 'bienes Patrimonio de la Humanidad' }, { n: Number(r.cinePct), f: pct(0), l: `fue al cine en ${r.cineAño}` }]
    case 'visor': return [{ n: Number(r.trenes), f: ent, l: 'trenes de Renfe circulando en la última foto' }, { n: Number(r.incidencias), f: ent, l: `incidencias de tráfico, ${ent(Number(r.cortes))} cortes` }]
    case 'pesca': return [{ n: Number(r.capturas) / 1000, f: v => `${ent(v)} mil t`, l: `pescadas por la flota en ${r.año}` }, { n: Number(r.barcos), f: ent, l: `barcos de pesca (${r.barcos0 ? ent(Number(r.barcos0)) + ' al principio de la serie' : r.barcosAño})` }]
    case 'presupuestos': return [{ n: Number(r.porHab), f: v => `${ent(v)} €`, l: `por vecino presupuestan los ayuntamientos (${r.año})` }, { n: Number(r.n), f: ent, l: 'ayuntamientos, busca el tuyo' }]
    case 'contratos': return [{ n: Number(r.eur) / 1e6, f: v => `${ent(v)} M€`, l: `adjudicados en ${Math.max(1, Math.round((Date.parse(String(r.hasta)) - Date.parse(String(r.desde))) / 864e5) + 1)} días` }, { n: Number(r.unaOferta), f: v => `${ent(v)} %`, l: 'de lotes con una sola oferta' }]
    case 'carreteras': return [{ n: Number(r.muertos), f: ent, l: `muertos en carretera en ${r.año}` }, { n: Number(r.primero), f: ent, l: `en ${r.primerAño}` }]
    case 'trenes': return [{ n: Number(r.hoy), f: ent, l: 'trenes de alta velocidad y larga distancia hoy' }, { n: Number(r.viajeros), f: v => `${es(v, 0)} M`, l: `viajeros al año (${r.año})` }]
    case 'deporte': return [{ n: Number(r.medallas), f: ent, l: 'medallas olímpicas' }, { n: Number(r.oros), f: ent, l: 'de oro' }]
    case 'montana': return [{ n: Number((r.techo as [string, number] | null)?.[1] ?? 0), f: v => `${es(v, 0)} m`, l: `${(r.techo as [string, number] | null)?.[0] ?? ''}, el techo de España` }, { n: Number(r.conNieve), f: ent, l: `de ${r.estaciones} estaciones con nieve hoy` }]
    case 'aeropuertos': return [{ n: Number(r.total) / 1e6, f: v => `${es(v, 1)} M`, l: `pasajeros en ${r.año}` }, { n: Number(r.primeroV) / 1e6, f: v => `${es(v, 1)} M`, l: `en ${r.primero}, el primero` }]
    case 'agricultura': return [{ n: Number(r.total) / 1000, f: v => `${es(v, 1)} mil M€`, l: `de producción agraria (${r.año})` }, { n: Number(r.cerdos) / 1000, f: v => `${es(v, 1)} M`, l: 'de cerdos' }]
    case 'clima': return [{ n: Number(r.anomalia), f: v => `${v >= 0 ? '+' : '−'}${es(Math.abs(v), 1)} °C`, l: `en ${r.año} frente a 1961-1990` }, { n: Number(r.estaciones), f: ent, l: 'observatorios con series largas' }]
    case 'sociedad': return [{ n: Number(r.emancipacion), f: v => `${es(v, 1)} años`, l: `al irse de casa (${r.emAño})` }, { n: Number(r.hijos), f: v => es(v, 2), l: `hijos por mujer (${r.hijosAño})` }]
    case 'derechos': return [{ n: Number(r.gasto), f: pct(1), l: `del PIB en protección social (${r.año})` }, { n: Number(r.sin) - Number(r.con), f: v => `${es(v, 0)} puntos`, l: 'de pobreza que quitan las prestaciones' }]
    case 'educacion': return [{ n: Number(r.abandono), f: pct(1), l: `de abandono escolar temprano (${r.año})` }, { n: Number(r.superior), f: pct(0), l: 'de 25 a 34 años con estudios superiores' }]
    case 'digital': return [{ n: Number(r.uso), f: pct(0), l: `usa internet (${r.usoAño})` }, { n: Number(r.ia), f: pct(1), l: `de empresas usa IA (${r.iaAño})` }]
    case 'ciencia': return [{ n: Number(r.pib), f: pct(2), l: `del PIB en I+D (${r.año})` }, { n: Number(r.investigadores), f: ent, l: 'investigadores a jornada completa' }]
    case 'empresas': return [{ n: Number(r.total) / 1e6, f: v => `${es(v, 2)} M`, l: `empresas en ${r.año}` }, { n: Number(r.creadas12), f: ent, l: 'sociedades nuevas en un año' }]
    case 'elecciones': { const ps = (r.partidos as { id: string; e: number }[] | undefined) ?? []; return [{ n: Number(ps[0]?.e ?? 0), f: ent, l: `escaños de ${ps[0]?.id ?? ''}, el primero` }, { n: Number(r.participacion), f: pct(2), l: 'de participación' }] }
    case 'historia': return [{ n: Number(r.total), f: ent, l: 'yacimientos prehistóricos en el mapa' }, { n: Number(r.periodos ?? 8), f: ent, l: 'periodos, de Orce a Roma' }]
    case 'aire': return [{ n: Number(r.gei) / 1000, f: v => `${es(v, 1)} Mt`, l: `de CO₂ equivalente en ${r.año}` }, { n: Number(r.vs1990), f: v => `${v > 0 ? '+' : '−'}${es(Math.abs(v), 1)} %`, l: 'frente a 1990' }]
    case 'seguridad': return [{ n: Number(r.total) / 1e6, f: v => `${es(v, 2)} M`, l: `delitos conocidos en ${r.año}` }, { n: Number(r.tasa), f: v => es(v, 1), l: 'por cada 1.000 habitantes' }]
    case 'poblacion': return [{ n: Number(r.total) / 1e6, f: v => `${es(v, 2)} M`, l: `habitantes (${r.año})` }, { n: Number(r.municipios), f: ent, l: 'municipios' }]
    default: return []
  }
}
export const FUENTE: Record<string, string> = { visor: 'Renfe, DGT y adsb.lol, cada 10 min', pesca: 'Eurostat, cada semana', presupuestos: 'Hacienda (CONPREL), cada semana', contratos: 'Plataforma de Contratación, cada día', carreteras: 'Eurostat y DGT, cada semana', trenes: 'Renfe y Eurostat, cada día', deporte: 'Wikipedia, Wikidata y Eurostat, cada semana', montana: 'Wikidata, Open-Meteo y NOAA, cada día', aeropuertos: 'Eurostat y AENA, cada semana', agricultura: 'Eurostat, cada semana', clima: 'NOAA y AEMET, cada semana', sociedad: 'Eurostat, cada semana', derechos: 'Eurostat, cada semana', educacion: 'Eurostat, cada semana', digital: 'Eurostat, cada semana', ciencia: 'Eurostat, cada semana', naturaleza: 'Wikipedia y Eurostat, cada semana', cultura: 'Wikidata y Eurostat, cada semana', empresas: 'INE y Eurostat, cada día', elecciones: 'Interior, vía Wikipedia, cada día', migraciones: 'Eurostat e INE, cada semana', historia: 'Wikidata, cada semana', hoy: 'IGN, AEMET, BOE, Red Eléctrica y BCE, cada dos horas', sanidad: 'INE y Eurostat, cada semana', turismo: 'INE y Eurostat, cada semana', igualdad: 'INE y Eurostat, cada semana', coches: 'DGT, cada mes', hogares: 'INE y Eurostat, cada semana', aire: 'Agencia Europea, cada dos horas', seguridad: 'Ministerio del Interior, cada trimestre', impuestos: 'Agencia Tributaria, cada semana', cuentas: 'Eurostat, cada semana', subvenciones: 'BDNS, cada día', vivienda: 'INE, cada semana', agua: `Datos del ${fecha}`, poblacion: 'Padrón del INE', economia: 'Eurostat, cada día', energia: 'En directo, Red Eléctrica', comercio: 'Eurostat, cada semana', gasolineras: 'Datos de hoy' }



const R = resumen as unknown as Record<string, Record<string, unknown>>
const es = (v: number, d = 1) => v.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d })

export const ICONO: Record<string, LucideIcon> = {
  poblacion: Users, sociedad: Building2, seguridad: ShieldCheck, igualdad: Scale, sanidad: HeartPulse, educacion: GraduationCap,
  economia: TrendingUp, vivienda: House, comercio: Ship, hogares: ShoppingBasket, turismo: Luggage, empresas: Factory, migraciones: Plane, derechos: HandHeart, ciencia: FlaskConical, digital: Cpu,
  cuentas: Landmark, impuestos: Receipt, presupuestos: PiggyBank, subvenciones: HandCoins, contratos: ScrollText,
  hoy: Radio, agua: Droplets, aire: Wind, clima: Thermometer, montana: Mountain, agricultura: Wheat,
  energia: Zap, gasolineras: Fuel, coches: Car, visor: Radar, pesca: Fish, trenes: TrainFront, aeropuertos: Plane, carreteras: Route, cultura: Landmark, deporte: Trophy, historia: Hourglass, elecciones: Vote, naturaleza: TreePine,
}
const ABIERTOS = AREAS.flatMap(a => TEMAS.filter(t => t.area === a.id && t.ruta))
const AREAS_ABIERTAS = AREAS.filter(a => ABIERTOS.some(t => t.area === a.id))
const PLAN = TEMAS.filter(t => !t.ruta)
const MARCA = '#3fe6ff'


/** Lo de hoy (terremotos, avisos, temperatura): el robot lo rehace cada dos horas y no se guarda en el repositorio, así que se pide al abrir. */
export type Vivo = { actualizado: string; items: { n: string; v: string; cambio?: number }[]; num?: { sismos24h?: number; magMax24h?: number | null; naranja?: number; anom?: number | null } }
function useHoy() {
  const [v, setV] = useState<Vivo | null>(null)
  useEffect(() => { fetch('./hoy/data/cinta.json').then(r => r.ok ? r.json() : null).then(setV, () => {}) }, [])
  return v
}
export function cifrasHoy(v: Vivo | null): { n: number; f: (x: number) => string; l: string }[] {
  const x = v?.num; if (!x) return []
  const out: { n: number; f: (x: number) => string; l: string }[] = []
  if (x.sismos24h != null) out.push({ n: x.sismos24h, f: v => es(v, 0), l: 'terremotos en las últimas 24 h' })
  if (x.anom != null) out.push({ n: x.anom, f: v => `${v > 0 ? '+' : ''}${es(v, 1)} °C`, l: 'frente a lo normal hoy' })
  if (x.naranja != null) out.push({ n: x.naranja, f: v => es(v, 0), l: 'zonas con aviso naranja o rojo' })
  return out
}

/** Cinta tipo canal de bolsa, fina y pegada arriba: lo que cambia cada día. */
const CINTA: { n: string; v: string; id: string; cambio?: number }[] = [
  { n: 'Embalses', v: `${es(reserva, 1)} %`, id: 'agua' },
  ...(R.energia ? [{ n: 'Luz hoy', v: `${es(Number(R.energia.pvpc), 3)} €/kWh`, id: 'energia' }, { n: 'Renovable ayer', v: `${es(Number(R.energia.ren), 0)} %`, id: 'energia' }] : []),
  ...(R.gasolineras ? [{ n: 'Gasolina 95', v: `${es(Number(R.gasolineras.g95), 3)} €`, id: 'gasolineras' }, { n: 'Diésel', v: `${es(Number(R.gasolineras.dsl), 3)} €`, id: 'gasolineras' }] : []),
  ...(R.economia ? [{ n: 'IPC', v: `${es((R.economia.ipc as [string, number])[1], 1)} %`, id: 'economia' }, { n: 'Paro', v: `${es((R.economia.paro as [string, number])[1], 1)} %`, id: 'economia' }, { n: 'PIB', v: `${es((R.economia.pib as [string, number])[1], 1)} %`, id: 'economia', cambio: (R.economia.pib as [string, number])[1] }] : []),
  ...(R.vivienda ? [{ n: 'Vivienda', v: `${es((R.vivienda.ipv_a as [string, number])[1], 1)} %`, id: 'vivienda', cambio: (R.vivienda.ipv_a as [string, number])[1] }] : []),
  ...(R.impuestos ? [{ n: 'Recaudación', v: `${es(Number(R.impuestos.var), 1)} %`, id: 'impuestos', cambio: Number(R.impuestos.var) }] : []),
  ...(R.coches ? [{ n: 'Enchufables', v: `${es(Number(R.coches.enchufables), 1)} %`, id: 'coches' }] : []),
  ...(R.sanidad?.muertes ? [{ n: 'Muertes en una semana', v: es(Number(R.sanidad.muertes), 0), id: 'sanidad' }] : []),
  ...(R.turismo ? [{ n: 'Turistas', v: `${es(Number(R.turismo.turistas) / 1e6, 1)} M`, id: 'turismo' }] : []),
]
function Cinta({ vivo }: { vivo: Vivo | null }) {
  const todos = [...CINTA, ...(vivo?.items ?? []).map(i => ({ ...i, id: 'hoy' }))]
  const items = (oculto: boolean) => todos.map((c, k) => { const t = TEMAS.find(x => x.id === c.id)!; return <a key={k} href={t.ruta} tabIndex={oculto ? -1 : undefined} style={{ '--c': t.color } as CSSProperties}>
    <i />{c.n} <b>{c.v}</b>{c.cambio != null && <em className={c.cambio >= 0 ? 'sube' : 'baja'}>{c.cambio >= 0 ? '▲' : '▼'}</em>}
  </a> })
  return <div className="cinta" role="region" aria-label="Indicadores del día">
    <span className="cinta-hoy"><i className="vivo" />Hoy</span>
    <div className="cinta-ver"><div className="cinta-pista"><span>{items(false)}</span><span aria-hidden>{items(true)}</span></div></div>
  </div>
}

/** La ficha del área elegida (o de todas): qué cuenta y qué temas tiene, sin repetir las cifras de las tarjetas. */
function Ficha({ area, setArea }: { area: AreaId | null; setArea: (a: AreaId | null) => void }) {
  const a = AREAS.find(x => x.id === area)
  const baja = () => document.getElementById('temas')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  return <div className="ficha" style={{ '--c': a?.color ?? MARCA } as CSSProperties} aria-live="polite">
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={area ?? 'todo'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .25 }}>
        {!a ? <>
          <h2><b><CountUp value={ABIERTOS.length} fmt={v => String(Math.round(v))} /></b> temas en {AREAS_ABIERTAS.length} áreas</h2>
          <p>Datos oficiales que se actualizan solos. Elige un área para ver qué cuenta, o baja a las fichas.</p>
          <ul className="fi-areas">{AREAS_ABIERTAS.map(x => <li key={x.id}><button onClick={() => setArea(x.id)} style={{ '--c': x.color } as CSSProperties}><i />{x.nombre}<small>{ABIERTOS.filter(t => t.area === x.id).length}</small></button></li>)}</ul>
        </> : <>
          <h2>{a.nombre}</h2>
          <p>{a.lema}</p>
          <ul className="fi-temas">{ABIERTOS.filter(t => t.area === a.id).map(t => { const Ico = ICONO[t.id] ?? TrendingUp
            return <li key={t.id}><a href={t.ruta} style={{ '--c': t.color } as CSSProperties}><Ico size={16} />{t.nombre}</a></li> })}</ul>
        </>}
        <button className="fi-bajar" onClick={baja}>Ver {a ? `las fichas de ${a.nombre}` : 'todas las fichas'}<ArrowDown size={16} /></button>
      </motion.div>
    </AnimatePresence>
  </div>
}

/** Tarjeta de tema: nombre, dato principal grande en su color, el secundario, la fuente y un micrográfico vivo. */
function Tarjeta({ t, i, vivo }: { t: Tema; i: number; vivo: Vivo | null }) {
  const [ref, vista] = useInView<HTMLAnchorElement>()
  const cs = t.id === 'hoy' ? cifrasHoy(vivo) : cifras(t.id), Ico = ICONO[t.id] ?? TrendingUp
  return <motion.li layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: .97, transition: { duration: .15 } }} transition={{ delay: (i % 3) * .05, duration: .4 }}>
    <a ref={ref} id={`tarjeta-${t.id}`} href={t.ruta} className={`tarjeta ${vista ? 'is-vista' : ''}`} style={{ '--c': t.color } as CSSProperties}>
      <div className="ta-txt">
        <h3><Ico size={16} strokeWidth={2} />{t.nombre}<ArrowUpRight size={15} className="ta-flecha" /></h3>
        {cs[0] && <><b className="ta-dato"><CountUp value={cs[0].n} fmt={cs[0].f} start={vista} duration={1.1} /></b><span className="ta-et">{cs[0].l}</span></>}
        {cs[1] && <span className="ta-sec"><b>{cs[1].f(cs[1].n)}</b> · {cs[1].l}</span>}
        <small className="ta-fuente">{FUENTE[t.id] ?? 'Datos oficiales'}</small>
      </div>
      <Micro id={t.id} c={t.color} />
    </a>
  </motion.li>
}

function Fichas({ area, setArea, vivo }: { area: AreaId | null; setArea: (a: AreaId | null) => void; vivo: Vivo | null }) {
  const chips: { id: AreaId | null; nombre: string; n: number }[] = [{ id: null, nombre: 'Todos', n: ABIERTOS.length }, ...AREAS_ABIERTAS.map(a => ({ id: a.id, nombre: a.nombre, n: ABIERTOS.filter(t => t.area === a.id).length }))]
  return <section className="fichas" id="temas" aria-labelledby="fichas-t">
    <h2 id="fichas-t" className="sr-only">Temas</h2>
    <LayoutGroup>
      <nav className="filtro" aria-label="Filtrar por área">
        {chips.map(c => <button key={c.id ?? 'todo'} onClick={() => setArea(c.id)} aria-pressed={area === c.id} className={area === c.id ? 'is-on' : ''}>
          {area === c.id && <motion.i className="filtro-pildora" layoutId="filtro-pildora" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <span>{c.nombre} <small>{c.n}</small></span>
        </button>)}
      </nav>
      <AnimatePresence mode="popLayout" initial={false}>
        {AREAS_ABIERTAS.filter(a => !area || a.id === area).map(a => <motion.section key={a.id} layout className="fi-area" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: .15 } }}>
          <header><h3 style={{ '--c': a.color } as CSSProperties}><i />{a.nombre}</h3><p>{a.lema}</p></header>
          <ul className="tarjetas">{ABIERTOS.filter(t => t.area === a.id).map((t, i) => <Tarjeta key={t.id} t={t} i={i} vivo={vivo} />)}</ul>
        </motion.section>)}
      </AnimatePresence>
    </LayoutGroup>
  </section>
}

/** «Pruébalo tú»: las herramientas que responden con tu dato (tu edad, tu casa, tu día), cada una con el color de su tema. */
const HERRAMIENTAS: { tema: string; hash: string; n: string; d: string; icon: LucideIcon }[] = [
  { tema: 'hogares', hash: 'quien', n: '¿Dónde está tu hogar?', d: 'Tu renta frente a la de toda España', icon: Calculator },
  { tema: 'clima', hash: 'dia', n: 'El día que naciste', d: 'Qué tiempo hizo cualquier día desde 1920', icon: CalendarHeart },
  { tema: 'sanidad', hash: 'vida', n: '¿Cuántos años quedan?', d: 'La tabla de vida a tu edad', icon: Hourglass },
  { tema: 'economia', hash: 'precios', n: 'El tique de la compra', d: 'Cuánto ha subido cada producto', icon: ShoppingBasket },
  { tema: 'vivienda', hash: 'hipotecas', n: 'Tu cuota de hipoteca', d: 'Con el euríbor de hoy y el de hace un año', icon: House },
  { tema: 'sociedad', hash: 'fiestas', n: 'Fiestas y puentes', d: 'El calendario de tu comunidad', icon: CalendarDays },
  { tema: 'hoy', hash: 'sol', n: 'Horas de sol', d: 'Amanecer y anochecer en cada capital', icon: Sun },
  { tema: 'poblacion', hash: '', n: 'Tu municipio', d: 'Población, paro y contratos en el mapa', icon: LocateFixed },
]
function Herramientas() {
  const items = HERRAMIENTAS.map(h => ({ ...h, t: TEMAS.find(t => t.id === h.tema) })).filter(h => h.t?.ruta)
  if (!items.length) return null
  return <section className="herramientas" aria-labelledby="herr-t">
    <h2 id="herr-t">Pruébalo con tus datos</h2>
    <ul>{items.map((h, i) => <motion.li key={h.n} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: .4, delay: i * .05 }}>
      <a href={h.t!.ruta + (h.hash ? '#' + h.hash : '')} style={{ '--c': h.t!.color } as CSSProperties}><h.icon size={20} /><b>{h.n}</b><span>{h.d}</span></a>
    </motion.li>)}</ul>
  </section>
}

function Pronto() {
  const [abierto, setAbierto] = useState(false)
  return <section className="pronto-caja">
    <button onClick={() => setAbierto(!abierto)} aria-expanded={abierto}><span><i />Próximamente <small>{PLAN.length} temas en preparación</small></span><ChevronDown size={18} style={{ transform: abierto ? 'rotate(180deg)' : undefined }} /></button>
    {abierto && <ul>{PLAN.map(t => { const Ico = ICONO[t.id] ?? TrendingUp; return <li key={t.id} style={{ '--c': t.color } as CSSProperties}><b><Ico size={15} />{t.nombre}</b><span>{AREAS.find(a => a.id === t.area)?.nombre}</span><p>{t.plan ?? t.lema}</p></li> })}</ul>}
  </section>
}

export default function Portada() {
  const reduce = useReducedMotion(), vivo = useHoy()
  const [area, setArea] = useState<AreaId | null>(null), [ambiente, setAmbiente] = useState(0)
  // con «todas», España va tomando el color de cada área, despacio
  useEffect(() => {
    if (area || reduce) return
    const id = setTimeout(() => setAmbiente(k => (k + 1) % (AREAS_ABIERTAS.length + 1)), 4200)
    return () => clearTimeout(id)
  }, [area, ambiente, reduce])
  const color = area ? AREAS.find(a => a.id === area)!.color : ambiente === 0 ? MARCA : AREAS_ABIERTAS[ambiente - 1].color
  return (
    <>
      <Cinta vivo={vivo} />
      <main className="portada">
        <div className="barra">
          <span className="barra-fecha"><span className="bf-largo">Datos oficiales · se actualizan solos · </span>{new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' })}</span>
          <span className="barra-der"><a href="./acerca/index.html">Acerca de</a><Instalar /></span>
        </div>
        <header className="cabecera">
          <div className="cab-txt">
            <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8, delay: .2 }}>España<span>en datos</span></motion.h1>
            <nav className="areas-sel" aria-label="Áreas">
              <button onClick={() => setArea(null)} aria-pressed={!area} className={!area ? 'is-on' : ''} style={{ '--c': MARCA } as CSSProperties}>Todo</button>
              {AREAS_ABIERTAS.map(a => <button key={a.id} onClick={() => setArea(area === a.id ? null : a.id)} aria-pressed={area === a.id} className={area === a.id ? 'is-on' : ''} style={{ '--c': a.color } as CSSProperties}><i />{a.nombre}</button>)}
            </nav>
            <Ficha area={area} setArea={setArea} />
          </div>
          <Hero color={color} />
        </header>
        <Herramientas />
        <Fichas area={area} setArea={setArea} vivo={vivo} />
        <Pronto />
        <footer className="pie">
          <p>Fuentes oficiales, enlazadas en cada tema: <A id="boletin">MITECO</A>, <A id="siane">IGN</A>, <A id="ine_padron">INE</A>, <A id="eurostat">Eurostat</A>, <A id="ree">REE</A>, <A id="aemet">AEMET</A>, DGT, BDNS, Agencia Tributaria y Ministerio del Interior. Sin registro, sin anuncios.</p>
          <p><a className="pie-acerca" href="./acerca/index.html">Acerca de España en datos · hecho por Istari Core</a></p>
        </footer>
      </main>
    </>
  )
}
