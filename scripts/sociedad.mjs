// Sociedad: cómo vivimos. Edad a la que nos vamos de casa, tenemos el primer hijo y nos casamos, cuántos hijos,
// tamaño de los hogares y quién vive solo, bodas y divorcios, hijos fuera del matrimonio, satisfacción con la vida
// y fecundidad por comunidad. Eurostat: yth_demo_030, demo_find, demo_nind, demo_ndivind, ilc_lvph01, ilc_lvph02,
// ilc_pw01, demo_r_find2.
// Escribe public/sociedad/data/sociedad.json, resumen.sociedad y fuentes/sociedad-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/sociedad/data'), { recursive: true })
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
/** Un indicador con todos los países, como serie por año */
async function paises(nombre, code, q, desde = 1990, libres = [], filtro = () => true, dec = 1) {
  const { filas } = await est(nombre, code, q, libres)
  const f = filas.filter(filtro), años = añosDe(f, desde), m = 10 ** dec
  return { años, series: Object.fromEntries(Object.keys(PAIS).map(g => [g, serie(f.filter(x => x.geo === g), años, v => v == null ? null : Math.round(v * m) / m)]).filter(([, x]) => x.some(v => v != null))), nombres: PAIS }
}

// 1) Edad media al irse de casa de los padres, por sexo
try { datos.emancipacion = await paises('emancipacion', 'yth_demo_030', 'sex=T', 2000) } catch (e) { log.avisos.push('emancipacion: ' + e.message) }
await espera(600)
// 2) Fecundidad: hijos por mujer, edad media de la madre y al primer hijo, hijos fuera del matrimonio
for (const [k, ind] of [['hijos', 'TOTFERRT'], ['edadMadre', 'AGEMOTH'], ['primerHijo', 'AGEMOTH1'], ['fueraMatrimonio', 'NMARPCT']]) {
  try { datos[k] = await paises(k, 'demo_find', `indic_de=${ind}`, 1975, [], () => true, k === 'hijos' ? 2 : 1) } catch (e) { log.avisos.push(k + ': ' + e.message) }
  await espera(500)
}
// 3) Bodas y divorcios por cada mil habitantes, y edad al primer matrimonio
try {
  // los códigos de demo_nind cambian: se baja todo y se buscan por la etiqueta
  const { filas, etiquetas } = await est('nupcialidad', 'demo_nind', '', ['indic_de'])
  const L = etiquetas.indic_de ?? {}
  log.nupcialidadCodigos = L
  const busca = (re) => Object.keys(L).find(c => re.test(L[c]))
  for (const [k, c0, re] of [['bodas', 'GNUPRT', /crude marriage rate/i], ['bodaEdadM', 'FAGEMAR1', /first marriage - females/i], ['bodaEdadH', 'MAGEMAR1', /first marriage - males/i]]) {
    const c = L[c0] ? c0 : busca(re); if (!c) continue
    const f = filas.filter(x => x.indic_de === c), años = añosDe(f, 1975)
    datos[k] = { años, series: porPais(f, años), nombres: PAIS }
  }
} catch (e) { log.avisos.push('nupcialidad: ' + e.message) }
await espera(500)
try { datos.divorcios = await paises('divorcios', 'demo_ndivind', 'indic_de=GDIVRT', 1975) } catch (e) { log.avisos.push('divorcios: ' + e.message) }
await espera(500)
// 4) Hogares: tamaño medio y reparto por tipo (España y UE)
try { datos.tamHogar = await paises('tamHogar', 'ilc_lvph01', 'unit=AVG', 2005) } catch (e) { log.avisos.push('tamHogar: ' + e.message) }
await espera(600)
try {
  const { filas, etiquetas } = await est('tiposHogar', 'ilc_lvph02', 'geo=ES&geo=EU27_2020', ['hhcomp'])
  const años = añosDe(filas, 2005), cods = ['A1_LT65', 'A1_GE65', 'A1_DCH', 'A2', 'A2_2LT65', 'A2_GE1_GE65', 'A2_DCH1', 'A2_DCH2', 'A2_DCH_GE3', 'A_GE3', 'A_GE3_DCH', 'A1', 'TOTAL']
  datos.tiposHogar = { años, lista: cods.filter(c => filas.some(f => f.hhcomp === c)).map(c => ({ id: c, n: etiquetas.hhcomp?.[c] ?? c, es: serie(filas.filter(f => f.geo === 'ES' && f.hhcomp === c), años), ue: serie(filas.filter(f => f.geo === 'EU27_2020' && f.hhcomp === c), años) })) }
} catch (e) { log.avisos.push('tiposHogar: ' + e.message) }
await espera(600)
// 5) Satisfacción con la vida (de 0 a 10)
try { datos.satisfaccion = await paises('satisfaccion', 'ilc_pw01', 'unit=RTG&sex=T&age=Y_GE16', 2013, ['isced11'], f => !f.isced11 || f.isced11 === 'TOTAL') } catch (e) { log.avisos.push('satisfaccion: ' + e.message) }
await espera(600)
// 6) Hijos por mujer por comunidad
try {
  const { filas } = await est('fecReg', 'demo_r_find2', 'indic_de=TOTFERRT')
  const f = filas.filter(x => NUTS[x.geo]), años = añosDe(f, 2000)
  datos.fecReg = { años, v: Object.fromEntries(Object.entries(NUTS).map(([k, n]) => [n, serie(f.filter(x => x.geo === k), años, v => v == null ? null : Math.round(v * 100) / 100)])) }
} catch (e) { log.avisos.push('fecReg: ' + e.message) }

writeFileSync(here('../public/sociedad/data/sociedad.json'), JSON.stringify(datos))
const ult = (s) => { if (!s) return [null, null]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const [i, em] = ult(datos.emancipacion?.series.ES), [j, hi] = ult(datos.hijos?.series.ES)
  r.sociedad = { emancipacion: em, emAño: i != null ? datos.emancipacion.años[i] : null, hijos: hi, hijosAño: j != null ? datos.hijos.años[j] : null, hitos: { casa: em, boda: ult(datos.bodaEdadM?.series.ES)[1], hijo: ult(datos.primerHijo?.series.ES)[1] } }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/sociedad-log.json'), JSON.stringify(log, null, 1))
console.log('sociedad', Object.keys(datos), log.avisos)
