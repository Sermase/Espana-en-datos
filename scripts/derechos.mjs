// Derechos sociales: cuánto gasta España en protección social y en qué (pensiones, sanidad, paro, familia…),
// cuánta pobreza quitan las prestaciones, cuánto cobra un jubilado frente a lo que ganaba, cuántas pensiones hay
// y la pobreza por comunidad. Eurostat: spr_exp_sum, ilc_li02, ilc_li09, ilc_li10, ilc_pnp3, spr_pns_ben, ilc_peps11n.
// Escribe public/derechos/data/derechos.json, resumen.derechos y fuentes/derechos-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/derechos/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function get(u, t = 180) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json() }
    catch (e) { if (i === 2) throw e; await espera(5000 * (i + 1)) }
  }
}
const EST = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
const TOTALES = ['TOTAL', 'T', 'TOT_SEC', 'TOT', 'ALL', 'POP', 'TOT_ALL', 'Y_GE15']
/** Descarga y deja solo las filas «total» en las dimensiones que no se piden (las de `libres` se dejan sueltas). */
async function est(nombre, code, q = '', libres = []) {
  const d = await get(`${EST}${code}?lang=en&${q}`)
  const ids = d.id, cats = ids.map(k => Object.keys(d.dimension[k].category.index)), size = d.size
  const fijo = {}
  ids.forEach((k, j) => { if (k === 'geo' || k === 'time' || libres.includes(k) || cats[j].length === 1) return; fijo[k] = cats[j].find(c => TOTALES.includes(c)) ?? cats[j][0] })
  const filas = []
  for (const [k, v] of Object.entries(d.value ?? {})) { let i = +k; const f = { v }; for (let j = ids.length - 1; j >= 0; j--) { f[ids[j]] = cats[j][i % size[j]]; i = Math.floor(i / size[j]) } if (Object.entries(fijo).every(([a, b]) => f[a] === b)) filas.push(f) }
  const etiquetas = Object.fromEntries(ids.map(k => [k, d.dimension[k].category.label]))
  log[nombre] = { filas: filas.length, fijo, dims: Object.fromEntries(ids.filter(k => k !== 'time' && k !== 'geo').map(k => [k, cats[ids.indexOf(k)].slice(0, 40)])) }
  return { filas, etiquetas }
}
const r1 = (v) => v == null ? null : Math.round(v * 10) / 10
const añosDe = (filas, desde = 2000) => [...new Set(filas.map(f => f.time))].filter(a => +a >= desde).sort()
const serie = (filas, años, red = r1) => años.map(a => red(filas.find(x => x.time === a)?.v ?? null))
const datos = { fecha: new Date().toISOString().slice(0, 10) }
const PAIS = { EU27_2020: 'UE', BE: 'Bélgica', BG: 'Bulgaria', CZ: 'Chequia', DK: 'Dinamarca', DE: 'Alemania', EE: 'Estonia', IE: 'Irlanda', EL: 'Grecia', ES: 'España', FR: 'Francia', HR: 'Croacia', IT: 'Italia', CY: 'Chipre', LV: 'Letonia', LT: 'Lituania', LU: 'Luxemburgo', HU: 'Hungría', MT: 'Malta', NL: 'Países Bajos', AT: 'Austria', PL: 'Polonia', PT: 'Portugal', RO: 'Rumanía', SI: 'Eslovenia', SK: 'Eslovaquia', FI: 'Finlandia', SE: 'Suecia', NO: 'Noruega' }
const NUTS = { ES11: 'Galicia', ES12: 'Asturias', ES13: 'Cantabria', ES21: 'País Vasco', ES22: 'Navarra', ES23: 'La Rioja', ES24: 'Aragón', ES30: 'Madrid', ES41: 'Castilla y León', ES42: 'Castilla-La Mancha', ES43: 'Extremadura', ES51: 'Cataluña', ES52: 'C. Valenciana', ES53: 'Illes Balears', ES61: 'Andalucía', ES62: 'Murcia', ES63: 'Ceuta', ES64: 'Melilla', ES70: 'Canarias' }
const porPais = (filas, años) => Object.fromEntries(Object.keys(PAIS).map(g => [g, serie(filas.filter(f => f.geo === g), años)]).filter(([, s]) => s.some(v => v != null)))

// 1) Gasto en protección social por función, % del PIB, España y UE (y el total de todos los países)
const FUN = { OLD: 'Jubilación', SRV: 'Viudedad y orfandad', SICK: 'Sanidad', DIS: 'Discapacidad', UNE: 'Desempleo', FAM: 'Familia e hijos', HOU: 'Vivienda', EXCL: 'Exclusión social' }
try {
  let filas = null
  for (const code of ['spr_exp_func', 'spr_exp_sum', 'spr_exp_gdp']) {
    try { filas = (await est('gasto_' + code, code, 'unit=PC_GDP', ['spfunc'])).filas; if (filas.length) { log.gastoTabla = code; break } } catch (e) { log.avisos.push('gasto ' + code + ': ' + e.message) }
    await espera(600)
  }
  if (!filas?.length) throw new Error('sin tabla de gasto')
  const años = añosDe(filas, 1995)
  const tot = filas.filter(f => f.spfunc === 'TOTAL')
  datos.gasto = { años, total: porPais(tot, años), nombres: PAIS, funciones: Object.entries(FUN).map(([id, n]) => ({ id, n, es: serie(filas.filter(f => f.geo === 'ES' && f.spfunc === id), años), ue: serie(filas.filter(f => f.geo === 'EU27_2020' && f.spfunc === id), años) })).filter(x => x.es.some(v => v != null)) }
} catch (e) { log.avisos.push('gasto: ' + e.message) }
await espera(800)

// 2) Cuánta pobreza quitan las prestaciones: riesgo de pobreza sin ninguna prestación (ni pensiones),
// con pensiones pero sin las demás, y con todas
try {
  const sin = await est('sinNada', 'ilc_li09', 'unit=PC&sex=T&age=TOTAL&rskpovth=B_60&statinfo=MED_EI')
  await espera(600)
  const pen = await est('conPensiones', 'ilc_li10', 'unit=PC&sex=T&age=TOTAL&rskpovth=B_60&statinfo=MED_EI')
  await espera(600)
  const conT = await est('conTodo', 'ilc_li02', 'unit=PC&sex=T&age=TOTAL&statinfo=MED_EI', ['rskpovth'])
  const cuenta = {}; conT.filas.forEach(f => { cuenta[f.rskpovth] = (cuenta[f.rskpovth] ?? 0) + 1 }); log.conTodoCodigos = cuenta
  const c60 = Object.keys(cuenta).filter(c => /60/.test(c)).sort((a, b) => cuenta[b] - cuenta[a])[0]
  log.conTodoUmbral = c60
  const con = { filas: conT.filas.filter(f => f.rskpovth === c60) }
  const años = añosDe(con.filas, 2005)
  const tres = (g) => ({ sin: serie(sin.filas.filter(f => f.geo === g), años), pen: serie(pen.filas.filter(f => f.geo === g), años), con: serie(con.filas.filter(f => f.geo === g), años) })
  datos.pobreza = { años, paises: Object.fromEntries(Object.keys(PAIS).map(g => [g, tres(g)]).filter(([, t]) => t.con.some(v => v != null))), nombres: PAIS }
} catch (e) { log.avisos.push('pobreza: ' + e.message) }
await espera(800)

// 3) Tasa de sustitución: pensión mediana de 65-74 años frente a los ingresos de 50-59 años que trabajan
try {
  const { filas } = await est('sustitucion', 'ilc_pnp3', 'sex=T')
  const años = añosDe(filas, 2005)
  // es una proporción (0,52): con dos decimales, no uno
  datos.sustitucion = { años, series: Object.fromEntries(Object.keys(PAIS).map(g => [g, serie(filas.filter(f => f.geo === g), años, v => v == null ? null : Math.round(v * 1000) / 1000)]).filter(([, x]) => x.some(v => v != null))), nombres: PAIS }
} catch (e) { log.avisos.push('sustitucion: ' + e.message) }
await espera(800)

// 4) Pensiones: personas que cobran una pensión, por tipo (España)
try {
  const { filas, etiquetas } = await est('pensiones', 'spr_pns_ben', 'geo=ES&sex=T', ['spdepb'])
  const dim = 'spdepb'
  const años = añosDe(filas, 2000)
  const cods = dim ? [...new Set(filas.map(f => f[dim]))] : []
  datos.pensiones = { años, dim, lista: cods.map(c => ({ id: c, n: etiquetas[dim]?.[c] ?? c, v: serie(filas.filter(f => f[dim] === c), años, v => v == null ? null : Math.round(v)) })).filter(x => x.v.some(v => v)) }
} catch (e) { log.avisos.push('pensiones: ' + e.message) }
await espera(800)

// 5) Riesgo de pobreza o exclusión social (AROPE) por comunidad
try {
  const { filas } = await est('arope', 'ilc_peps11n', 'unit=PC')
  const f = filas.filter(x => NUTS[x.geo]), años = añosDe(f, 2015)
  datos.arope = { años, v: Object.fromEntries(Object.entries(NUTS).map(([k, n]) => [n, serie(f.filter(x => x.geo === k), años)])), es: serie(filas.filter(x => x.geo === 'ES'), años) }
} catch (e) { log.avisos.push('arope: ' + e.message) }

writeFileSync(here('../public/derechos/data/derechos.json'), JSON.stringify(datos))
const ult = (s) => { if (!s) return [null, null]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const [i, g] = ult(datos.gasto?.total.ES)
  const p = datos.pobreza?.paises.ES, [j, sinP] = ult(p?.sin), [, conP] = ult(p?.con)
  const fun = datos.gasto ? Object.fromEntries(datos.gasto.funciones.map(x => [x.id, ult(x.es)[1]])) : null
  r.derechos = { gasto: g, año: i != null ? datos.gasto.años[i] : null, sin: sinP, con: conP, pobAño: j != null ? datos.pobreza.años[j] : null, funciones: fun }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/derechos-log.json'), JSON.stringify(log, null, 1))
console.log('derechos', Object.keys(datos), log.avisos)
