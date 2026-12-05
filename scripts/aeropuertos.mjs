// Aeropuertos: pasajeros de cada aeropuerto español año a año y mes a mes, sus rutas con más pasajeros y dónde están.
// Eurostat (estadísticas de transporte aéreo, que en España aporta AENA a través del Ministerio de Transportes):
// avia_paoa (pasajeros por aeropuerto), avia_par_es (pasajeros por ruta desde España). Coordenadas y nombres: Wikidata
// por código OACI. Escribe public/aeropuertos/data/aeropuertos.json, resumen.aeropuertos y fuentes/aeropuertos-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/aeropuertos/data'), { recursive: true })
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
const Q = 'unit=PAS&tra_meas=PAS_CRD'

// 1) Pasajeros al año de todos los aeropuertos europeos; nos quedamos con los españoles (código ES_xxxx)
let aer = []
try {
  const { filas, etiquetas } = await est('anual', 'avia_paoa', `freq=A&${Q}`, ['rep_airp'])
  const es = filas.filter(f => f.rep_airp?.startsWith('ES_'))
  const años = añosDe(es, 2000)
  aer = [...new Set(es.map(f => f.rep_airp))].map(c => ({ c, oaci: c.slice(3), n0: etiquetas.rep_airp?.[c] ?? c, v: serie(es.filter(f => f.rep_airp === c), años, v => v == null ? null : Math.round(v)) })).filter(a => a.v.some(x => x))
  datos.anual = { años }
  // los europeos más grandes del último año completo, para comparar
  const k = años.length - 1, eu = filas.filter(f => f.time === años[k] && f.v != null).sort((a, b) => b.v - a.v).slice(0, 40)
  datos.europa = { año: años[k], lista: eu.map(f => ({ c: f.rep_airp, n: etiquetas.rep_airp?.[f.rep_airp] ?? f.rep_airp, v: Math.round(f.v) })) }
} catch (e) { log.avisos.push('anual: ' + e.message) }
await espera(800)

// 2) Mes a mes, los aeropuertos españoles (de 10 en 10 para no pasarse de tamaño)
try {
  const meses = new Set(), m = {}
  for (let i = 0; i < aer.length; i += 10) {
    const lote = aer.slice(i, i + 10)
    const { filas } = await est('mensual' + i, 'avia_paoa', `freq=M&${Q}&${lote.map(a => 'rep_airp=' + a.c).join('&')}&sinceTimePeriod=2010-01`, ['rep_airp'])
    for (const f of filas) { const t = f.time.replace('M', '-'); meses.add(t); (m[f.rep_airp] ??= {})[t] = Math.round(f.v) }
    await espera(600)
  }
  const ms = [...meses].sort()
  datos.mensual = { meses: ms }
  for (const a of aer) a.m = ms.map(t => m[a.c]?.[t] ?? null)
} catch (e) { log.avisos.push('mensual: ' + e.message) }
await espera(800)

// 3) Rutas: pasajeros por par de aeropuertos desde España, último año
try {
  const { filas, etiquetas } = await est('rutas', 'avia_par_es', `freq=A&${Q}`, ['airp_pr'])
  const años = añosDe(filas, 2015), y = años.at(-1)
  log.rutasDims = Object.keys(etiquetas)
  // airp_pr es el par «ES_LEBL_ES_LEPA»: cada ruta sale dos veces, una por sentido; se suman y se deja una
  const fy = filas.filter(f => f.time === y && f.v != null && /^[A-Z]{2}_[A-Z0-9]{4}_[A-Z]{2}_[A-Z0-9]{4}$/.test(f.airp_pr))
  const suma = new Map()
  for (const f of fy) { const a = f.airp_pr.slice(0, 7), b = f.airp_pr.slice(8); const key = [a, b].sort().join('|'); const o = suma.get(key) ?? { a: key.split('|')[0], b: key.split('|')[1], v: 0 }; o.v += f.v; suma.set(key, o) }
  // las rutas entre dos aeropuertos españoles salen en los dos aeropuertos: su suma cuenta cada pasajero dos veces
  const rutas = [...suma.values()].map(o => ({ ...o, v: Math.round(o.b.startsWith('ES_') && o.a.startsWith('ES_') ? o.v / 2 : o.v) })).sort((x, z) => z.v - x.v).slice(0, 150)
  datos.rutas = { año: y, lista: rutas }
} catch (e) { log.avisos.push('rutas: ' + e.message) }
await espera(800)

// 4) Coordenadas y nombre en español de cada aeropuerto (Wikidata, por código OACI)
try {
  const codigos = [...new Set([...aer.map(a => a.oaci), ...(datos.rutas?.lista ?? []).flatMap(r => [r.a.slice(3), r.b.slice(3)])])]
  const q = `SELECT ?icao ?lab ?c ?ciudadLabel WHERE { VALUES ?icao { ${codigos.map(c => '"' + c + '"').join(' ')} } ?a wdt:P239 ?icao; wdt:P625 ?c. OPTIONAL { ?a rdfs:label ?lab FILTER(lang(?lab) = "es") } OPTIONAL { ?a wdt:P931 ?ciudad } SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". } }`
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...UA, accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(120000) })
  const b = (await r.json()).results.bindings
  const geo = {}
  for (const x of b) { const m = x.c.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/); if (!m || geo[x.icao.value]) continue; geo[x.icao.value] = { lon: +(+m[1]).toFixed(3), lat: +(+m[2]).toFixed(3), n: x.lab?.value ?? null, ciudad: x.ciudadLabel?.value ?? null } }
  datos.geo = geo
  log.geo = Object.keys(geo).length + ' de ' + codigos.length
} catch (e) { log.avisos.push('geo: ' + e.message) }

const corto = (s) => s.replace(/^(Spain|España)\s*[-:]\s*/i, '').replace(/\s*airport$/i, '').trim()
datos.aeropuertos = aer.map(a => ({ c: a.c, oaci: a.oaci, n: datos.geo?.[a.oaci]?.ciudad ?? corto(a.n0), nombre: datos.geo?.[a.oaci]?.n ?? corto(a.n0), lon: datos.geo?.[a.oaci]?.lon ?? null, lat: datos.geo?.[a.oaci]?.lat ?? null, v: a.v, m: a.m ?? null })).sort((a, b) => (b.v.at(-1) ?? 0) - (a.v.at(-1) ?? 0))
writeFileSync(here('../public/aeropuertos/data/aeropuertos.json'), JSON.stringify(datos))
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const años = datos.anual?.años ?? [], k = años.length - 1
  const tot = años.map((_, i) => datos.aeropuertos.reduce((s, a) => s + (a.v[i] ?? 0), 0))
  r.aeropuertos = { total: tot[k] ?? null, año: años[k] ?? null, primero: datos.aeropuertos[0]?.n ?? null, primeroV: datos.aeropuertos[0]?.v[k] ?? null, serie: tot.slice(-15) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/aeropuertos-log.json'), JSON.stringify(log, null, 1))
console.log('aeropuertos', datos.aeropuertos.length, log.avisos)
