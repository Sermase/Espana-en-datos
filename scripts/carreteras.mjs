// Carreteras: muertos en las carreteras desde 1990 en España y Europa y por comunidad, quién muere (conductor,
// pasajero, peatón, ciclista…), kilómetros de autopista y coches por habitante.
// Eurostat: tran_r_acci, tran_sf_roadus, road_if_motorwa, road_eqs_carhab, tps00001.
// Escribe public/carreteras/data/carreteras.json, resumen.carreteras y fuentes/carreteras-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/carreteras/data'), { recursive: true })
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

// 1) y 2) Muertos en carretera (tran_r_acci trae países y regiones NUTS 2): número de España, por millón de habitantes
// en todos los países y por comunidad
try {
  const { filas } = await est('regiones', 'tran_r_acci', 'victim=KIL', ['unit'])
  const us = [...new Set(filas.map(f => f.unit))]; log.unidadesReg = us
  const U = us.find(u => /HAB/.test(u)) ?? us[0]
  const nr = filas.filter(f => f.geo === 'ES' && f.unit === 'NR'), añosN = añosDe(nr, 1990)
  datos.muertos = { años: añosN, es: serie(nr, añosN, v => v == null ? null : Math.round(v)) }
  const pm = filas.filter(f => PAIS[f.geo] && f.unit === U), añosP = añosDe(pm, 1990)
  datos.porMillon = { años: añosP, series: porPais(pm, añosP), nombres: PAIS }
  const f = filas.filter(x => NUTS[x.geo] && x.unit === U), años = añosDe(f, 2000)
  datos.regiones = { años, unidad: U, v: Object.fromEntries(Object.entries(NUTS).map(([k, n]) => [n, serie(f.filter(x => x.geo === k), años, v => v == null ? null : Math.round(v))])) }
} catch (e) { log.avisos.push('regiones: ' + e.message) }
await espera(800)

// 3) Quién muere: conductor, pasajero o peatón, y por edad (España)
try {
  const { filas } = await est('usuarios', 'tran_sf_roadus', 'geo=ES&unit=NR', ['pers_cat', 'age'])
  const años = añosDe(filas, 2010), r = v => v == null ? null : Math.round(v)
  const cat = filas.filter(f => f.age === 'TOTAL'), ed = filas.filter(f => f.pers_cat === 'TOTAL')
  datos.usuarios = { años, lista: ['DRIV', 'PAS', 'PED'].map(c => ({ id: c, n: { DRIV: 'Conductores', PAS: 'Pasajeros', PED: 'Peatones' }[c], v: serie(cat.filter(f => f.pers_cat === c), años, r) })).filter(x => x.v.some(v => v)),
    edades: ['Y_LT15', 'Y15-17', 'Y18-24', 'Y25-49', 'Y50-64', 'Y_GE65'].map(c => ({ id: c, n: { Y_LT15: 'Menos de 15', 'Y15-17': '15 a 17', 'Y18-24': '18 a 24', 'Y25-49': '25 a 49', 'Y50-64': '50 a 64', Y_GE65: '65 y más' }[c], v: serie(ed.filter(f => f.age === c), años, r) })).filter(x => x.v.some(v => v)) }
} catch (e) { log.avisos.push('usuarios: ' + e.message) }
await espera(800)

// 4) Autopistas (km) y coches por cada mil habitantes, todos los países
try {
  const { filas } = await est('autopistas', 'road_if_motorwa', 'unit=KM&tra_infr=MWAY')
  const años = añosDe(filas, 1990)
  datos.autopistas = { años, series: porPais(filas, años), nombres: PAIS }
} catch (e) { log.avisos.push('autopistas: ' + e.message) }
await espera(800)
try {
  const { filas } = await est('coches', 'road_eqs_carhab', 'unit=NR')
  const años = añosDe(filas, 1990)
  datos.coches = { años, series: porPais(filas, años), nombres: PAIS }
} catch (e) { log.avisos.push('coches: ' + e.message) }

writeFileSync(here('../public/carreteras/data/carreteras.json'), JSON.stringify(datos))
const ult = (s) => { if (!s) return [null, null]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const m = datos.muertos?.es, [i, u] = ult(m), i0 = m ? m.findIndex(v => v != null) : -1
  r.carreteras = { muertos: u, año: i != null ? datos.muertos.años[i] : null, primero: i0 >= 0 ? m[i0] : null, primerAño: i0 >= 0 ? datos.muertos.años[i0] : null, serie: (m ?? []).filter(v => v != null).slice(-35) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/carreteras-log.json'), JSON.stringify(log, null, 1))
console.log('carreteras', Object.keys(datos), log.avisos)
