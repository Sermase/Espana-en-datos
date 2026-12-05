// Campo: qué produce la agricultura y la ganadería española y cuánto vale (cuentas económicas de la agricultura),
// qué parte de la producción europea sale de España, cuántos animales hay frente a personas, el campo por comunidad
// y la agricultura ecológica. Eurostat: aact_eaa01, apro_mt_lspig, apro_mt_lscatl, apro_mt_lssheep, apro_mt_lsgoat,
// agr_r_accts, org_cropar, tps00001.
// Escribe public/agricultura/data/agricultura.json, resumen.agricultura y fuentes/agricultura-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/agricultura/data'), { recursive: true })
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
const ES_NOMBRE = { '01000': 'Cereales', '02000': 'Plantas industriales', '03000': 'Forrajes', '04000': 'Hortalizas y flores', '05000': 'Patatas', '06000': 'Frutas', '07000': 'Vino', '08000': 'Aceite de oliva', '09000': 'Otros cultivos', '11000': 'Animales', '12000': 'Productos animales', '13000': 'Servicios agrarios', '14000': 'Actividades secundarias',
  '01100': 'Trigo', '01200': 'Centeno', '01300': 'Cebada', '01400': 'Avena', '01500': 'Maíz', '01600': 'Arroz', '01900': 'Otros cereales', '02100': 'Oleaginosas', '02200': 'Proteaginosas', '02300': 'Tabaco', '02400': 'Remolacha', '02900': 'Otras industriales',
  '04100': 'Hortalizas frescas', '04200': 'Plantas y flores', '06100': 'Fruta fresca', '06200': 'Cítricos', '06300': 'Frutas tropicales', '06400': 'Uva', '06500': 'Aceitunas', '07100': 'Vino de calidad', '07200': 'Otros vinos',
  '11100': 'Vacuno', '11200': 'Porcino', '11300': 'Equino', '11400': 'Ovino y caprino', '11500': 'Aves', '11900': 'Otros animales', '12100': 'Leche', '12200': 'Huevos', '12900': 'Otros productos animales' }
const TOT = { '18000': 'Producción de la rama agraria' }

// 1) Valor de la producción agraria por producto, España y UE (millones de euros, precios básicos)
try {
  let r = null
  for (const q of ['geo=ES&geo=EU27_2020&unit=MIO_EUR&indic_ag=PROD_BP', 'geo=ES&geo=EU27_2020&unit=MIO_EUR', 'geo=ES&geo=EU27_2020']) {
    try { r = await est('cuentas', 'aact_eaa01', q, ['itm_newa', 'indic_ag', 'unit']); log.cuentasQ = q; break } catch (e) { log.avisos.push('cuentas ' + q + ': ' + e.message); await espera(600) }
  }
  if (!r) throw new Error('sin cuentas')
  const ind = log.cuentas.dims.indic_ag ?? [], uni = log.cuentas.dims.unit ?? []
  const I = ['PROD_BP', 'PROD_PP'].find(x => ind.includes(x)) ?? ind[0], U = ['MIO_EUR'].find(x => uni.includes(x)) ?? uni[0]
  log.cuentasElegido = [I, U]
  const filas = r.filas.filter(f => (!f.indic_ag || f.indic_ag === I) && (!f.unit || f.unit === U)), etiquetas = r.etiquetas
  const años = añosDe(filas, 2000)
  const L = etiquetas.itm_newa ?? {}
  log.codigos = Object.entries(L).filter(([c]) => /^\d{5}$/.test(c)).map(([c, n]) => c + ' ' + n).slice(0, 80)
  const s = (g, c) => serie(filas.filter(f => f.geo === g && f.itm_newa === c), años, v => v == null ? null : Math.round(v))
  const grupos = Object.keys(L).filter(c => /^\d\d000$/.test(c) && +c < 15000).map(c => {
    const hijos = Object.keys(L).filter(h => h.slice(0, 2) === c.slice(0, 2) && /^\d\d[1-9]00$/.test(h))
    return { id: c, n: ES_NOMBRE[c] ?? L[c], v: s('ES', c), ue: s('EU27_2020', c), hojas: (hijos.length ? hijos : [c]).map(h => ({ id: h, n: ES_NOMBRE[h] ?? L[h], v: s('ES', h), ue: s('EU27_2020', h) })).filter(h => h.v.some(x => x)) }
  }).filter(g => g.v.some(x => x))
  datos.produccion = { años, grupos, total: s('ES', '18000'), totalUE: s('EU27_2020', '18000') }
} catch (e) { log.avisos.push('cuentas: ' + e.message) }
await espera(800)

// 2) Cabaña ganadera: miles de cabezas a final de año (el código de total es el mayor de cada tabla)
const CABAÑA = [['cerdos', 'apro_mt_lspig'], ['vacas', 'apro_mt_lscatl'], ['ovejas', 'apro_mt_lssheep'], ['cabras', 'apro_mt_lsgoat']]
datos.cabaña = {}
for (const [k, code] of CABAÑA) {
  try {
    const { filas } = await est('cab_' + k, code, 'geo=ES&geo=EU27_2020&unit=THS_HD', ['animals', 'month'])
    const meses = [...new Set(filas.map(f => f.month))]
    const mes = ['M11_M12', 'M12', 'M05_M06'].find(m => meses.includes(m)) ?? meses[0]
    const f = filas.filter(x => !x.month || x.month === mes)
    const años = añosDe(f, 1990)
    const tot = (g) => años.map(a => { const vs = f.filter(x => x.geo === g && x.time === a).map(x => x.v).filter(v => v != null); return vs.length ? Math.round(Math.max(...vs)) : null })
    datos.cabaña[k] = { años, es: tot('ES'), ue: tot('EU27_2020') }
  } catch (e) { log.avisos.push(k + ': ' + e.message) }
  await espera(600)
}
try {
  const { filas } = await est('poblacion', 'tps00001', 'geo=ES')
  const años = añosDe(filas, 1990)
  datos.personas = { años, v: serie(filas, años, v => v == null ? null : Math.round(v / 1000)) }
} catch (e) { log.avisos.push('poblacion: ' + e.message) }
await espera(600)

// 3) Producción de la rama agraria por comunidad (millones de euros)
try {
  let filas = null
  for (const code of ['agr_r_accts', 'aact_eaa04', 'aact_eaa05']) {
    try { filas = (await est('regiones_' + code, code, 'unit=MIO_EUR&itm_newa=18000', ['indic_ag'])).filas; if (filas.length) { log.regionesTabla = code; break } } catch (e) { log.avisos.push('regiones ' + code + ': ' + e.message) }
    await espera(600)
  }
  if (!filas?.length) throw new Error('sin tabla regional')
  const inds = [...new Set(filas.map(f => f.indic_ag))]; const I = ['PROD_BP', 'PROD_PP'].find(x => inds.includes(x)) ?? inds[0]
  filas = filas.filter(f => !f.indic_ag || f.indic_ag === I)
  const f = filas.filter(x => NUTS[x.geo]), años = añosDe(f, 2000)
  datos.regiones = { años, v: Object.fromEntries(Object.entries(NUTS).map(([k, n]) => [n, serie(f.filter(x => x.geo === k), años, v => v == null ? null : Math.round(v))])) }
} catch (e) { log.avisos.push('regiones: ' + e.message) }
await espera(600)

// 4) Superficie de agricultura ecológica (% de la superficie agraria), todos los países
try {
  const { filas } = await est('eco', 'org_cropar', 'crops=UAAXK0000&agprdmet=TOTAL&unit=PC_UAA', [])
  const años = añosDe(filas, 2005)
  datos.ecologica = { años, series: porPais(filas, años), nombres: PAIS }
} catch (e) { log.avisos.push('eco: ' + e.message) }

writeFileSync(here('../public/agricultura/data/agricultura.json'), JSON.stringify(datos))
const ult = (s) => { if (!s) return [null, null]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const [i, t] = ult(datos.produccion?.total), [, ue] = ult(datos.produccion?.totalUE), [, cer] = ult(datos.cabaña?.cerdos?.es)
  const g = datos.produccion?.grupos ?? []
  r.agricultura = { total: t, año: i != null ? datos.produccion.años[i] : null, pctUE: t && ue ? Math.round(t / ue * 1000) / 10 : null, cerdos: cer, grupos: i != null ? g.map(x => [x.n, x.v[i]]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 6) : [] }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/agricultura-log.json'), JSON.stringify(log, null, 1))
console.log('agricultura', Object.keys(datos), log.avisos)
