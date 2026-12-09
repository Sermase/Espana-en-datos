import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Barras, LineChart, nf } from '../graficos'
import { reduced } from '../graficos/util'
import { Vasos } from './Vasos'

// estado.json (scripts/estado.mjs): IGAE en miles de euros; Eurostat en millones
type Mrr = { año: number; hasta?: number; total: number[]; secciones: (string | number)[][]; capitulos: (string | number)[][] }
type Serie = Record<string, number>
export type DatosEstado = {
  fecha: string; año: number; mes: number; prorroga: boolean | null
  ritmo: number[][]                                    // [mes, créditos, obligaciones, créditos año anterior, obligaciones año anterior] (no financieras)
  secciones: [string, number, number, number, number, number, number][] // nombre, créditos, comprometido, obligaciones, pagos, créditos y obligaciones del año anterior
  capitulos: [string, number, number, number, number][]
  politicas: [string, string, string, number, number, number][]          // código, área, política, créditos, obligaciones, pagos
  mrr: Mrr[]
  eurostat: Record<string, { actualizado: string; series: Record<string, Serie> }>
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const ACC = '#9fc5ff', AMA = '#ffd166', VERDE = '#7be0b0'
/** miles de euros → texto */
const M = (miles: number) => Math.abs(miles) >= 1e6 ? `${nf(miles / 1e6, 1)} mil M€` : Math.abs(miles) >= 1e3 ? `${nf(miles / 1e3, 0)} M€` : `${nf(miles)} mil €`
const pct = (a: number, b: number) => b ? a / b * 100 : 0
const P = (v: number) => `${nf(Math.round(v))} %`
const PEQ = new Set(['y', 'e', 'de', 'del', 'la', 'las', 'el', 'los', 'con', 'a', 'para', 'por', 'ue'])
const ABREV: [RegExp, string][] = [
  [/U\. ?E\./g, 'UE'], [/ASUNTOS EXT\./, 'ASUNTOS EXTERIORES'], [/REL\. CORTES/, 'RELACIONES CON LAS CORTES'], [/F\. PROFESIONAL/, 'FORMACIÓN PROFESIONAL'],
  [/MEM\. DEMOCR\./, 'MEMORIA DEMOCRÁTICA'], [/RETO DEMOGR\./, 'RETO DEMOGRÁFICO'], [/DERECHOS SOC\./, 'DERECHOS SOCIALES'], [/S\.S\./, 'SEGURIDAD SOCIAL'],
  [/^PARA LA TRANSF\. DIGITAL.*/, 'TRANSFORMACIÓN DIGITAL Y FUNCIÓN PÚBLICA'], [/APORTAC\./, 'APORTACIONES'], [/OTRAS RELAC\. FINANC\. CON ENTES TERRIT\./, 'OTRAS RELACIONES CON COMUNIDADES Y AYUNTAMIENTOS'],
  [/SISTEMAS DE FINANC\. DE ENTES TERRIT\./, 'FINANCIACIÓN DE COMUNIDADES Y AYUNTAMIENTOS'], [/FONDOS DE COMPENSACIÓN INTERTERRIT\./, 'FONDO DE COMPENSACIÓN INTERTERRITORIAL'],
  [/RELACIONES FINANCIERAS CON LA UE/, 'APORTACIÓN AL PRESUPUESTO DE LA UE'], [/FDO\./, 'FONDO'], [/GTOS?\.?/, 'GASTOS'], [/BIEN$/, 'BIENES Y SERVICIOS'], [/IMPREVIS?$/, 'IMPREVISTOS'],
]
/** «GASTOS CORRIENTES EN BIENES Y SERVICIOS» → «Gastos corrientes en bienes y servicios» */
const frase = (s: string) => { let t = s.trim(); for (const [r, v] of ABREV) t = t.replace(r, v); t = t.toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1) }
/** «TRANSICIÓN ECOLÓGICA Y RETO DEMOGR.» → «Transición Ecológica y Reto Demográfico» */
export const bonita = (s: string) => {
  let t = s.trim(); for (const [r, v] of ABREV) t = t.replace(r, v)
  if (t !== t.toUpperCase()) return t
  return t.toLowerCase().split(' ').map((w, i) => i && PEQ.has(w) ? (w === 'ue' ? 'UE' : w) : w === 'ue' ? 'UE' : w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

export function useEstado() {
  const [d, setD] = useState<DatosEstado | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/estado.json').then(r => r.json()).then(setD, () => setErr(true)) }, [])
  return { d, err }
}

/** El presupuesto del Estado: cuánto tiene, a qué ritmo lo gasta y en qué. */
export function Estado({ d }: { d: DatosEstado }) {
  const mes = MESES[d.mes - 1], r = d.ritmo.at(-1)!
  const eA = pct(r[2], r[1]), eP = pct(r[4], r[3]), dif = eA - eP
  const pol = d.politicas.filter(p => p[0] !== '00' && p[3] > 0).sort((a, b) => b[3] - a[3])
  const polGasto = pol.reduce((s, p) => s + p[3], 0)
  const deuda = pol.find(p => /deuda/i.test(p[2]))
  const secc = d.secciones.filter(s => s[1] >= 300000 && !/CONTINGENCIA/i.test(s[0])).map(s => ({ s, e: pct(s[3], s[1]) })).sort((a, b) => a.e - b.e)
  const capNF = d.capitulos.filter(c => !/ACTIVOS|PASIVOS|CONTINGENCIA/i.test(c[0]) && c[1] > 0)
  return <div className="graficos">
    <Card t={`El presupuesto del Estado, hasta ${mes} de ${d.año}`} wide lead={<>
      {d.prorroga && <>No hay ley de presupuestos para {d.año}: siguen valiendo, <b>prorrogados</b>, los del último año aprobado, con los ajustes que permite la ley. </>}
      Para su gasto ordinario (sin contar la deuda que devuelve ni los préstamos que da) el Estado tiene {M(r[1])}. Hasta {mes} ha gastado <b>{nf(Math.round(eA))} de cada 100 €</b>,
      {Math.abs(dif) < 1 ? ' lo mismo que' : <> {nf(Math.abs(Math.round(dif)))} {Math.abs(Math.round(dif)) === 1 ? 'punto' : 'puntos'} {dif > 0 ? 'más' : 'menos'} que</>} a estas alturas de {d.año - 1}.</>}>
      <Vasos vasos={[{ n: `${d.año}, hasta ${mes}`, v: eA }, { n: `${d.año - 1}, hasta ${mes}`, v: eP }]} />
    </Card>
    <Card t="El ritmo, mes a mes" lead={`Parte de lo presupuestado que ya se ha gastado (obligaciones reconocidas), acumulada desde enero.`}>
      <LineChart titulo={`Ejecución del presupuesto del Estado, ${d.año} frente a ${d.año - 1}`} unidad="% de los créditos, operaciones no financieras" alto={210}
        series={[{ id: 'a', nombre: String(d.año), datos: d.ritmo.map(x => [x[0], pct(x[2], x[1])] as [number, number]), color: ACC, area: true },
          { id: 'p', nombre: String(d.año - 1), datos: d.ritmo.map(x => [x[0], pct(x[4], x[3])] as [number, number]), color: AMA, fondo: true }]}
        fx={v => MESES[Math.round(v) - 1] ?? ''} fxEje={v => (MESES[Math.round(v) - 1] ?? '').slice(0, 3)} fy={P} yMin={0} />
      <p className="nota">El año anterior, en el mismo mes, para comparar. Los últimos meses del año suelen acelerar.</p>
    </Card>
    <Card t="En qué se va" lead={<>Créditos de cada política de gasto en {d.año}. {deuda && <>La deuda pública ({M(deuda[3])}) incluye devolver la que vence, que se vuelve a pedir.</>}</>}>
      <Barras titulo={`Presupuesto del Estado por política de gasto, ${d.año}`} fmt={M} limite={10} suma
        items={pol.map(p => ({ id: p[0], nombre: p[2], sub: `gastado el ${P(pct(p[4], p[3]))} hasta ${mes}`, valor: p[3], color: /deuda/i.test(p[2]) ? '#7f939c' : ACC }))} />
      <p className="nota">Suma {M(polGasto)}. No entran las transferencias internas entre organismos del Estado.</p>
    </Card>
    <Card t="Ministerio a ministerio" wide lead={<>Lo gastado sobre lo presupuestado hasta {mes}, de menos a más. El que menos: <b>{bonita(secc[0]?.s[0] ?? '')}</b>, con el {P(secc[0]?.e ?? 0)}.</>}>
      <Barras titulo={`Ejecución por secciones del presupuesto hasta ${mes} de ${d.año}`} fmt={P} max={100} limite={12}
        items={secc.map(({ s, e }) => ({ id: s[0], nombre: bonita(s[0]), sub: `${M(s[3])} de ${M(s[1])}${s[5] ? ` · en ${d.año - 1}, ${P(pct(s[6], s[5]))}` : ''}`, valor: Math.round(e), color: e < 50 ? AMA : ACC }))} />
      <p className="nota">Secciones con 300 millones o más. Un porcentaje bajo puede ser un pago que llega a final de año (subvenciones, transferencias) o dinero que no se llegará a gastar.</p>
    </Card>
    <Card t="Por tipo de gasto" lead="Capítulos del gasto ordinario: lo presupuestado y, al lado, cuánto se ha gastado.">
      <Barras titulo={`Presupuesto del Estado por capítulos, ${d.año}`} fmt={M} limite={7} suma items={capNF.map(c => ({ id: c[0], nombre: frase(c[0]), sub: `gastado el ${P(pct(c[2], c[1]))}`, valor: c[1], color: /INVERSIONES/i.test(c[0]) ? AMA : ACC }))} />
    </Card>
    <Card t="¿Y lo que no se gasta?" lead="Por regla general se pierde: al acabar el año, los créditos que no se han convertido en obligaciones se anulan.">
      <ul className="lista">
        <li>Es la regla de la temporalidad (art. 49 de la Ley General Presupuestaria). Solo en los casos tasados del art. 58 un remanente pasa al año siguiente («incorporación de crédito»), y hay que financiarlo quitándolo del Fondo de Contingencia o de otros créditos.</li>
        <li>Los fondos del Mecanismo de Recuperación tienen una regla propia (Real Decreto-ley 36/2020): sus remanentes se pueden incorporar y se financian con deuda.</li>
        <li>En los ayuntamientos pasa algo parecido (arts. 175 y 182 de la Ley de Haciendas Locales): lo de proyectos con financiación finalista se incorpora obligatoriamente.</li>
      </ul>
    </Card>
  </div>
}

const ser = (d: DatosEstado, ds: string, k: string): Serie => d.eurostat?.[ds]?.series?.[k] ?? {}
const suma = (s: Serie, hasta?: string) => Object.entries(s).filter(([y]) => !hasta || y <= hasta).reduce((a, [, v]) => a + (v ?? 0), 0)
const ultimo = (s: Serie) => { const ys = Object.keys(s).filter(y => s[y] != null).sort(); return ys.length ? [ys.at(-1)!, s[ys.at(-1)!]] as const : null }
const PAISES: Record<string, string> = { ES: 'España', IT: 'Italia', FR: 'Francia', DE: 'Alemania', PL: 'Polonia', PT: 'Portugal', EL: 'Grecia', RO: 'Rumanía', HU: 'Hungría', CZ: 'Chequia', SK: 'Eslovaquia', HR: 'Croacia', BG: 'Bulgaria', SI: 'Eslovenia', LT: 'Lituania', LV: 'Letonia', EE: 'Estonia', AT: 'Austria', BE: 'Bélgica', NL: 'Países Bajos', IE: 'Irlanda', FI: 'Finlandia', SE: 'Suecia', DK: 'Dinamarca', LU: 'Luxemburgo', MT: 'Malta', CY: 'Chipre', EU27_2020: 'Toda la UE' }

/** Asignado, recibido y gastado: tres barras que se van estrechando. */
function Embudo({ pasos }: { pasos: { n: string; v: number; sub: string; color: string }[] }) {
  const sin = reduced(), max = Math.max(...pasos.map(p => p.v), 1)
  return <div className="embudo" role="list">
    {pasos.map((p, i) => <div key={p.n} className="embudo-paso" role="listitem">
      <div className="embudo-t"><b>{p.n}</b><span>{M(p.v * 1000)}</span></div>
      <div className="embudo-pista"><motion.i style={{ background: p.color }} initial={sin ? false : { width: 0 }} animate={{ width: `${p.v / max * 100}%` }} transition={{ duration: 1, delay: i * .3, ease: 'easeOut' }} /></div>
      <small>{p.sub}</small>
    </div>)}
  </div>
}

/** Fondos europeos del Mecanismo de Recuperación: lo que llega, lo que se gasta y en qué. */
export function Fondos({ d }: { d: DatosEstado }) {
  const recG = ser(d, 'gov_rrf_fa', 'NET|F2R_F4R|GRNT|STK|MIO_EUR|ES'), recL = ser(d, 'gov_rrf_fa', 'NET|F2R_F4R|LOAN|STK|MIO_EUR|ES')
  const recGpc = ser(d, 'gov_rrf_fa', 'NET|F2R_F4R|GRNT|STK|PC_ALLOC|ES')
  const usoG = ser(d, 'gov_rrf_use', 'TOTAL|GRNT|MIO_EUR|ES'), usoL = ser(d, 'gov_rrf_use', 'TOTAL|LOAN|MIO_EUR|ES')
  const u = ultimo(recG)
  if (!u) return <p className="nota">Los datos de los fondos europeos llegan en la próxima actualización.</p>
  const [Y, rec] = u, usado = suma(usoG, Y), pc = recGpc[Y], asignado = pc ? rec / (pc / 100) : 0
  const recPr = recL[Y] ?? 0, usoPr = suma(usoL, Y)
  const años = Object.keys(usoG).filter(y => y <= Y).sort()
  let acu = 0
  const usadoAcum = años.map(y => [Number(y), acu += usoG[y] ?? 0] as [number, number])
  const comp = [['P51G', 'Inversión pública', 'obras, equipos y programas informáticos de las propias administraciones'], ['D9', 'Ayudas para invertir', 'a empresas, hogares y otras entidades'], ['CUR', 'Gasto corriente', 'personal, compras y ayudas corrientes'], ['CAP_OTH', 'Otros gastos de capital', ''], ['OTH', 'Otros costes', 'que no cuentan como gasto (por ejemplo, préstamos)']] as const
  const compV = comp.map(([k, n, s]) => ({ id: k, nombre: n, sub: s || undefined, valor: Math.round(suma(ser(d, 'gov_rrf_use', `${k}|GRNT|MIO_EUR|ES`), Y)) * 1000, color: k === 'P51G' ? AMA : k === 'D9' ? ACC : VERDE })).filter(x => x.valor > 0)
  const paises = Object.keys(PAISES).map(g => ({ g, usado: suma(ser(d, 'gov_rrf_use', `TOTAL|GRNT|PC_ALLOC|${g}`), Y), rec: ser(d, 'gov_rrf_fa', `NET|F2R_F4R|GRNT|STK|PC_ALLOC|${g}`)[Y] })).filter(p => p.usado > 0 && p.rec != null).sort((a, b) => b.usado - a.usado)
  const puesto = paises.filter(p => p.g !== 'EU27_2020').findIndex(p => p.g === 'ES') + 1
  const ue = paises.find(p => p.g === 'EU27_2020')
  // dentro del presupuesto del Estado (IGAE)
  const ult = d.mrr.at(-1), ant = d.mrr.find(m => m.año === (ult?.año ?? 0) - 1)
  const tot = (m?: Mrr) => m ? { cred: m.total[3], orn: m.total[5], pag: m.total[6] } : null
  const tA = tot(ult), tP = tot(ant)
  const capA = (ult?.capitulos ?? []).map(c => ({ n: String(c[0]), cred: Number(c[4]), orn: Number(c[6]) })).filter(c => c.cred > 0)
  const act = capA.find(c => /ACTIVOS/i.test(c.n))
  return <div className="graficos">
    <Card t="Del dinero asignado al gastado" wide lead={<>Hasta {Y}, de las subvenciones del Mecanismo de Recuperación asignadas a España ya habían llegado <b>{M(rec * 1000)}</b>{asignado ? <> ({P(pc)})</> : null}, y las administraciones habían gastado <b>{M(usado * 1000)}</b>: {nf(Math.round(pct(usado, rec)))} de cada 100 € recibidos.</>}>
      <Embudo pasos={[
        ...(asignado ? [{ n: 'Asignado', v: asignado, sub: 'subvenciones del plan de España', color: '#5d7d8a' }] : []),
        { n: 'Recibido', v: rec, sub: `lo que había pagado la Comisión hasta ${Y}`, color: ACC },
        { n: 'Gastado', v: usado, sub: `gasto de Estado, comunidades y ayuntamientos pagado con estos fondos, ${años[0]}-${Y}`, color: AMA },
      ]} />
      <p className="nota">Además, en préstamos del Mecanismo habían llegado {M(recPr * 1000)} y se habían usado {M(usoPr * 1000)}. «Gastado» es el gasto en contabilidad nacional que Eurostat atribuye a estos fondos: cuenta cuando la administración gasta, no cuando el dinero llega a quien lo recibe.</p>
    </Card>
    <Card t="Año a año" lead="Lo recibido de Bruselas y lo gastado, acumulado.">
      <LineChart titulo={`Fondos del Mecanismo de Recuperación en España, recibidos y gastados (millones de euros acumulados)`} unidad="millones de euros acumulados" alto={210}
        series={[{ id: 'rec', nombre: 'Recibido', datos: Object.keys(recG).filter(y => y <= Y).sort().map(y => [Number(y), recG[y]] as [number, number]), color: ACC },
          { id: 'uso', nombre: 'Gastado', datos: usadoAcum, color: AMA, area: true }]}
        fx={v => String(Math.round(v))} fy={v => `${nf(v)} M€`} yMin={0} />
      <p className="nota">Solo subvenciones. El hueco entre las dos líneas es dinero que ha llegado y aún no se ha gastado.</p>
    </Card>
    <Card t="En qué se ha gastado" lead={<>De lo gastado hasta {Y}: la inversión pública se lleva el {P(pct(compV.find(c => c.id === 'P51G')?.valor ?? 0, usado * 1000))}.</>}>
      <Barras titulo={`Gasto pagado con subvenciones del Mecanismo de Recuperación, ${años[0]}-${Y}`} fmt={M} suma limite={5} items={compV} />
    </Card>
    <Card t="España frente al resto" wide lead={<>Gastado sobre lo asignado en subvenciones, hasta {Y}. España, {puesto}.ª de {paises.filter(p => p.g !== 'EU27_2020').length} con el {P(paises.find(p => p.g === 'ES')?.usado ?? 0)}{ue ? <>; toda la UE, el {P(ue.usado)}</> : null}.</>}>
      <Barras titulo={`Subvenciones del Mecanismo de Recuperación gastadas, en % de lo asignado, hasta ${Y}`} fmt={P} max={100} limite={Math.max(12, paises.findIndex(p => p.g === 'ES') + 2)}
        items={paises.map(p => ({ id: p.g, nombre: PAISES[p.g], sub: `recibido el ${P(p.rec)}`, valor: Math.round(p.usado), color: p.g === 'ES' ? AMA : p.g === 'EU27_2020' ? '#c7dde4' : ACC, destacado: p.g === 'ES' }))} />
    </Card>
    {ult && tA && <Card t={`Dentro del presupuesto del Estado, ${ult.año}${ult.hasta ? ` (hasta ${MESES[ult.hasta - 1]})` : ''}`} wide lead={<>El Estado tiene {M(tA.cred)} de créditos del Mecanismo y ha reconocido obligaciones por {M(tA.orn)} ({P(pct(tA.orn, tA.cred))}); pagado, {M(tA.pag)}.{tP && <> En {ant!.año}: {M(tP.cred)}, {M(tP.orn)} reconocido ({P(pct(tP.orn, tP.cred))}).</>}{act && act.orn > tA.orn * .3 && <> Ojo: {M(act.orn)} son <b>activos financieros</b>, sobre todo préstamos y aportaciones a fondos que luego prestan; ese dinero aún no ha llegado a una empresa o a una familia.</>}</>}>
      <div className="dos">
        <div><Barras titulo={`Créditos del Mecanismo por ministerio, ${ult.año}`} fmt={M} limite={10} suma
          items={ult.secciones.filter(s => Number(s[4]) > 0).sort((a, b) => Number(b[4]) - Number(a[4])).map(s => ({ id: String(s[0]), nombre: bonita(String(s[0])), sub: `reconocido el ${P(pct(Number(s[6]), Number(s[4])))}`, valor: Number(s[4]), color: ACC }))} /></div>
        <div><Barras titulo={`Créditos del Mecanismo por tipo de gasto, ${ult.año}`} fmt={M} limite={7} suma
          items={capA.sort((a, b) => b.cred - a.cred).map(c => ({ id: c.n, nombre: frase(c.n), sub: `reconocido el ${P(pct(c.orn, c.cred))}`, valor: c.cred, color: /ACTIVOS/i.test(c.n) ? '#7f939c' : /INVERSIONES/i.test(c.n) ? AMA : ACC }))} /></div>
      </div>
      <p className="nota">Una obligación reconocida por el Estado no siempre es dinero en la calle: muchas son transferencias a comunidades autónomas, que luego convocan sus ayudas. Por eso Eurostat, que mira a todas las administraciones, da cifras distintas.</p>
    </Card>}
  </div>
}
