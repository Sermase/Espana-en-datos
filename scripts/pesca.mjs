// Mar y pesca: capturas desde 1990 de España y Europa y por especie, acuicultura por especie y valor, desembarques en
// valor y la flota pesquera (barcos, arqueo y potencia).
// Eurostat: fish_ca_main, fish_aq2a, fish_ld_main, fish_fleet_alt. Escribe public/pesca/data/pesca.json, resumen.pesca y
// fuentes/pesca-log.json (con dimensiones y unidades de cada tabla para revisar los códigos).
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/pesca/data'), { recursive: true })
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
const r0 = v => v == null ? null : Math.round(v)
const TOT = (cats) => cats.find(c => /^(F00|TOTAL|SPECIES_TOT|F_TOT)$/i.test(c)) ?? null

// 1) Capturas totales (toneladas de peso vivo) por país, y por especie en España (dos llamadas: la tabla entera da 413)
const especie = (c) => !/^F\d+$/.test(c) && c !== 'TOTAL'
try {
  const { filas } = await est('capturas', 'fish_ca_main', 'unit=TLW&species=F00')
  const años = añosDe(filas, 1990)
  datos.capturas = { años, series: porPais(filas, años), nombres: PAIS }
} catch (e) { log.avisos.push('capturas: ' + e.message) }
await espera(800)
try {
  const { filas, etiquetas } = await est('capturasEs', 'fish_ca_main', 'unit=TLW&geo=ES', ['species'])
  const es = filas.filter(f => especie(f.species)), a2 = añosDe(es, 1990), k = a2.length - 1
  const ult = Object.entries(Object.groupBy(es.filter(f => f.time === a2[k]), f => f.species)).map(([c, l]) => [c, l[0].v]).sort((a, b) => b[1] - a[1]).slice(0, 15)
  datos.especies = { año: a2[k], lista: ult.map(([c, v]) => ({ id: c, n: etiquetas.species?.[c] ?? c, v: r0(v) })) }
} catch (e) { log.avisos.push('capturasEs: ' + e.message) }
await espera(800)

// 2) Acuicultura: toneladas y euros, España por especie y países en total
try {
  const { filas, etiquetas } = await est('acuicultura', 'fish_aq2a', '', ['species', 'unit'])
  const us = [...new Set(filas.map(f => f.unit))]; log.acuiUnidades = us
  const sp = [...new Set(filas.map(f => f.species))], t = TOT(sp); log.acuiTotal = t
  const T = us.find(u => /TLW/.test(u)) ?? us[0], E = us.find(u => /EUR/.test(u))
  const tot = filas.filter(f => f.species === t && f.unit === T), años = añosDe(tot, 1990)
  datos.acuicultura = { años, series: porPais(tot, años), nombres: PAIS, valor: E ? serie(filas.filter(f => f.geo === 'ES' && f.species === t && f.unit === E), años, r0) : null, unidadValor: E ?? null }
  // Por especie, España: el mejillón no trae la fila «total» de entorno y método, así que se toma la fila total si existe
  // y si no se suman las de detalle
  const { filas: fe, etiquetas: le } = await est('acuiEs', 'fish_aq2a', `geo=ES&unit=${T}`, ['species', 'aquaenv', 'aquameth'])
  const es = fe.filter(f => especie(f.species)), a2 = añosDe(es, 1990), k = a2.length - 1
  const valor = (rows) => { const t = rows.find(r => r.aquaenv === 'TOTAL' && r.aquameth === 'TOTAL'); if (t) return t.v
    const m = rows.filter(r => r.aquameth === 'TOTAL' && r.aquaenv !== 'TOTAL'); if (m.length) return m.reduce((a, r) => a + r.v, 0)
    const e2 = rows.filter(r => r.aquaenv === 'TOTAL' && r.aquameth !== 'TOTAL'); if (e2.length) return e2.reduce((a, r) => a + r.v, 0)
    return rows.filter(r => r.aquaenv !== 'TOTAL' && r.aquameth !== 'TOTAL').reduce((a, r) => a + r.v, 0) }
  const top = Object.entries(Object.groupBy(es.filter(f => f.time === a2[k]), f => f.species)).map(([c, l]) => [c, valor(l)]).sort((a, b) => b[1] - a[1]).slice(0, 10)
  Object.assign(etiquetas, { species: { ...(etiquetas.species ?? {}), ...(le.species ?? {}) } })
  datos.acuiEspecies = { año: a2[k], lista: top.map(([c, v]) => ({ id: c, n: etiquetas.species?.[c] ?? c, v: r0(v) })) }
} catch (e) { log.avisos.push('acuicultura: ' + e.message) }
await espera(800)

// 3) Desembarques en euros (valor de la pesca en puerto), España y países
try {
  const { filas } = await est('desembarques', 'fish_ld_main', '', ['unit', 'species'])
  const us = [...new Set(filas.map(f => f.unit))]; log.desUnidades = us
  const sp = [...new Set(filas.map(f => f.species))], t = TOT(sp)
  const E = us.find(u => /EUR/.test(u)) ?? us[0], T = us.find(u => /TPW|TLW/.test(u))
  const f2 = filas.filter(f => (t ? f.species === t : true))
  const años = añosDe(f2.filter(f => f.unit === E), 1990)
  datos.desembarques = { años, euros: porPais(f2.filter(f => f.unit === E), años), toneladas: T ? porPais(f2.filter(f => f.unit === T), años) : null, nombres: PAIS, unidad: E }
} catch (e) { log.avisos.push('desembarques: ' + e.message) }
await espera(800)

// 4) Flota: barcos, arqueo (GT) y potencia (kW)
try {
  const { filas } = await est('flota', 'fish_fleet_alt', '', ['unit'])
  const us = [...new Set(filas.map(f => f.unit))]; log.flotaUnidades = us
  const N = us.find(u => /^NR$/.test(u)) ?? us.find(u => /NR/.test(u)), G = us.find(u => /GT/.test(u)), K = us.find(u => /KW/.test(u))
  const años = añosDe(filas.filter(f => f.unit === N), 1990)
  datos.flota = { años, barcos: porPais(filas.filter(f => f.unit === N), años), gt: G ? serie(filas.filter(f => f.geo === 'ES' && f.unit === G), años, r0) : null, kw: K ? serie(filas.filter(f => f.geo === 'ES' && f.unit === K), años, r0) : null, nombres: PAIS }
} catch (e) { log.avisos.push('flota: ' + e.message) }

writeFileSync(here('../public/pesca/data/pesca.json'), JSON.stringify(datos))
const ult = (s) => { if (!s) return [null, null]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const c = datos.capturas?.series.ES, [i, v] = ult(c), [j, b] = ult(datos.flota?.barcos.ES), [, b0] = [0, datos.flota?.barcos.ES?.find(x => x != null)]
  r.pesca = { capturas: v, año: i != null ? datos.capturas.años[i] : null, barcos: b, barcosAño: j != null ? datos.flota.años[j] : null, barcos0: b0 ?? null, serie: (c ?? []).filter(x => x != null).slice(-30) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/pesca-log.json'), JSON.stringify(log, null, 1))
console.log('pesca', Object.keys(datos), log.avisos)
