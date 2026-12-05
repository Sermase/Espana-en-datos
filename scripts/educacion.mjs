// Educación: abandono temprano (España, Europa y comunidades), nivel de estudios por edad (el «reloj de arena»
// español), jóvenes que ni estudian ni trabajan, alumnos por nivel, alumnos por profesor, gasto público
// y qué estudian quienes se gradúan en la universidad.
// Eurostat: edat_lfse_14, edat_lfse_16, edat_lfse_03, edat_lfse_20, educ_uoe_enrt01, educ_uoe_perp04,
// educ_uoe_fine06, educ_uoe_grad02.
// Escribe public/educacion/data/educacion.json, resumen.educacion y fuentes/educacion-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/educacion/data'), { recursive: true })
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

// 1) Abandono temprano (18-24 años que no siguen estudiando tras la ESO), todos los países, por sexo en España
try {
  const { filas } = await est('abandono', 'edat_lfse_14', 'unit=PC&wstatus=POP', ['sex'])
  const t = filas.filter(f => f.sex === 'T'), años = añosDe(t)
  datos.abandono = { años, series: porPais(t, años), nombres: PAIS, h: serie(filas.filter(f => f.geo === 'ES' && f.sex === 'M'), años), m: serie(filas.filter(f => f.geo === 'ES' && f.sex === 'F'), años) }
} catch (e) { log.avisos.push('abandono: ' + e.message) }
await espera(800)
try {
  const { filas } = await est('abandonoReg', 'edat_lfse_16', 'unit=PC&sex=T')
  const f = filas.filter(x => NUTS[x.geo]), años = añosDe(f)
  datos.abandonoReg = { años, v: Object.fromEntries(Object.entries(NUTS).map(([k, n]) => [n, serie(f.filter(x => x.geo === k), años)])) }
} catch (e) { log.avisos.push('abandonoReg: ' + e.message) }
await espera(800)

// 2) Nivel de estudios: bajo (hasta la ESO), medio (bachillerato y FP de grado medio) y alto (superior), por edad, España y UE
try {
  const { filas } = await est('nivel', 'edat_lfse_03', 'unit=PC&sex=T&geo=ES&geo=EU27_2020&isced11=ED0-2&isced11=ED3_4&isced11=ED5-8&age=Y25-34&age=Y35-44&age=Y45-54&age=Y55-64&age=Y25-64', ['isced11', 'age'])
  const años = añosDe(filas)
  const N = { 'ED0-2': 'bajo', ED3_4: 'medio', 'ED5-8': 'alto' }
  datos.nivel = { años, edades: ['Y25-34', 'Y35-44', 'Y45-54', 'Y55-64', 'Y25-64'].map(a => ({ id: a, n: a.slice(1).replace('-', '-'), es: Object.fromEntries(Object.entries(N).map(([c, k]) => [k, serie(filas.filter(f => f.geo === 'ES' && f.age === a && f.isced11 === c), años)])), ue: Object.fromEntries(Object.entries(N).map(([c, k]) => [k, serie(filas.filter(f => f.geo === 'EU27_2020' && f.age === a && f.isced11 === c), años)])) })) }
} catch (e) { log.avisos.push('nivel: ' + e.message) }
await espera(800)

// 3) Jóvenes de 15 a 29 años que ni estudian ni trabajan
try {
  const { filas } = await est('nini', 'edat_lfse_20', 'unit=PC&sex=T&age=Y15-29')
  const años = añosDe(filas)
  datos.nini = { años, es: serie(filas.filter(f => f.geo === 'ES'), años), ue: serie(filas.filter(f => f.geo === 'EU27_2020'), años) }
} catch (e) { log.avisos.push('nini: ' + e.message) }
await espera(800)

// 4) Alumnos por nivel (España)
const NIVEL = { ED0: 'Infantil', ED1: 'Primaria', ED2: 'ESO', ED34: 'Bachillerato y FP media', ED3: 'Bachillerato y FP media', ED4: 'Postsecundaria', ED5: 'FP superior', ED6: 'Grado', ED7: 'Máster', ED8: 'Doctorado' }
try {
  const { filas } = await est('alumnos', 'educ_uoe_enrt01', 'geo=ES&unit=NR', ['isced11'])
  const años = añosDe(filas, 2013)
  const cods = [...new Set(filas.map(f => f.isced11))].filter(c => NIVEL[c] && !(c === 'ED3' && filas.some(f => f.isced11 === 'ED34')))
  datos.alumnos = { años, lista: cods.map(c => ({ id: c, n: NIVEL[c], v: serie(filas.filter(f => f.isced11 === c), años, v => v == null ? null : Math.round(v)) })) }
} catch (e) { log.avisos.push('alumnos: ' + e.message) }
await espera(800)

// 5) Alumnos por profesor, España y UE
try {
  const { filas } = await est('ratio', 'educ_uoe_perp04', 'geo=ES&geo=EU27_2020&isced11=ED1&isced11=ED2&isced11=ED3', ['isced11'])
  const años = añosDe(filas, 2013)
  datos.ratio = { años, lista: ['ED1', 'ED2', 'ED3'].map(c => ({ id: c, n: { ED1: 'Primaria', ED2: 'ESO', ED3: 'Bachillerato y FP' }[c], es: serie(filas.filter(f => f.isced11 === c && f.geo === 'ES'), años), ue: serie(filas.filter(f => f.isced11 === c && f.geo === 'EU27_2020'), años) })) }
} catch (e) { log.avisos.push('ratio: ' + e.message) }
await espera(800)

// 6) Gasto público en educación, % del PIB
try {
  const { filas: todas } = await est('gasto', 'educ_uoe_fine06', 'unit=PC_GDP', ['isced11'])
  const cods = log.gasto.dims.isced11 ?? []
  const N = ['ED0-8', 'ED1-8', 'ED02-8', 'ED1-6'].find(c => cods.includes(c)) ?? cods[0]
  const filas = todas.filter(f => !f.isced11 || f.isced11 === N)
  log.gastoNivel = N
  const años = añosDe(filas, 2012)
  datos.gasto = { años, series: porPais(filas, años) }
} catch (e) { log.avisos.push('gasto: ' + e.message) }
await espera(800)

// 7) Qué se estudia: graduados universitarios por campo (España)
const CAMPO = { F00: 'Programas genéricos', F01: 'Educación', F02: 'Artes y humanidades', F03: 'Ciencias sociales y periodismo', F04: 'Empresa, administración y derecho', F05: 'Ciencias naturales y matemáticas', F06: 'Informática y comunicaciones', F07: 'Ingeniería y arquitectura', F08: 'Agricultura y veterinaria', F09: 'Salud y servicios sociales', F10: 'Servicios' }
try {
  const { filas } = await est('campos', 'educ_uoe_grad02', 'geo=ES&unit=NR&isced11=ED5-8', ['iscedf13', 'sex'])
  const años = añosDe(filas, 2013)
  datos.campos = { años, lista: Object.entries(CAMPO).map(([c, n]) => ({ id: c, n, v: serie(filas.filter(f => f.iscedf13 === c && f.sex === 'T'), años, v => v == null ? null : Math.round(v)), m: serie(filas.filter(f => f.iscedf13 === c && f.sex === 'F'), años, v => v == null ? null : Math.round(v)) })).filter(x => x.v.some(v => v)) }
} catch (e) { log.avisos.push('campos: ' + e.message) }

writeFileSync(here('../public/educacion/data/educacion.json'), JSON.stringify(datos))
const ult = (s) => { if (!s) return [null, null]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const es = datos.abandono?.series.ES, [i, ab] = ult(es)
  const alto = datos.nivel?.edades.find(e => e.id === 'Y25-34')?.es.alto, [j, al] = ult(alto)
  r.educacion = { abandono: ab, año: i != null ? datos.abandono.años[i] : null, abandonoUE: ult(datos.abandono?.series.EU27_2020)[1], superior: al, supAño: j != null ? datos.nivel.años[j] : null, serie: (es ?? []).slice(-20) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/educacion-log.json'), JSON.stringify(log, null, 1))
console.log('educacion', Object.keys(datos), log.avisos)
