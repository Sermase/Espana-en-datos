// Energía en Europa y a largo plazo: dependencia del exterior, parte renovable (total, electricidad, transporte y calor)
// de cada país, y toda la energía primaria de España por fuente desde 1990.
// Eurostat: nrg_ind_id, nrg_ind_ren, nrg_bal_c (GIEC, KTOE). Escribe public/energia/data/europa.json y fuentes/energia-europa-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/energia/data'), { recursive: true })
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

try {
  const { filas } = await est('dependencia', 'nrg_ind_id', 'unit=PC&siec=TOTAL')
  const años = añosDe(filas, 1990)
  datos.dependencia = { años, series: porPais(filas, años), nombres: PAIS }
} catch (e) { log.avisos.push('dependencia: ' + e.message) }
await espera(800)
try {
  const { filas } = await est('renovables', 'nrg_ind_ren', 'unit=PC', ['nrg_bal'])
  const años = añosDe(filas, 2004)
  datos.renovables = { años, nombres: PAIS, tipos: Object.fromEntries(['REN', 'REN_ELC', 'REN_TRA', 'REN_HEAT_CL'].map(t => [t, porPais(filas.filter(f => f.nrg_bal === t), años)])) }
} catch (e) { log.avisos.push('renovables: ' + e.message) }
await espera(800)
const FUENTES = { 'C0000X0350-0370': 'Carbón', 'O4000XBIO': 'Petróleo', G3000: 'Gas natural', N900H: 'Nuclear', RA000: 'Renovables', E7000: 'Electricidad importada (saldo)', 'W6100_6220': 'Residuos no renovables' }
try {
  // GIEC no existe en nrg_bal_c: consumo interior bruto es GIC (si no, energía bruta disponible, GAE)
  const sq = Object.keys(FUENTES).map(k => 'siec=' + encodeURIComponent(k)).join('&')
  let filas = []
  for (const b of ['GIC', 'GAE']) { filas = (await est('primaria', 'nrg_bal_c', `geo=ES&nrg_bal=${b}&unit=KTOE&${sq}`, ['siec'])).filas; log.balance = b; if (filas.length) break; await espera(800) }
  log.siec = [...new Set(filas.map(f => f.siec))].slice(0, 80)
  const años = añosDe(filas, 1990)
  datos.primaria = { años, lista: Object.entries(FUENTES).map(([id, n]) => ({ id, n, v: serie(filas.filter(f => f.siec === id), años, v => v == null ? null : Math.round(v)) })).filter(x => x.v.some(v => v)) }
} catch (e) { log.avisos.push('primaria: ' + e.message) }

writeFileSync(here('../public/energia/data/europa.json'), JSON.stringify(datos))
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/energia-europa-log.json'), JSON.stringify(log, null, 1))
console.log('energia europa', Object.keys(datos), log.avisos)
