// Centrales eléctricas de España y red de alta tensión, para el «Mapa de centrales» de Energía.
//  1) OpenStreetMap (ODbL), vía Overpass: todas las power=plant con su potencia (plant:output:electricity) y su fuente.
//  2) Wikidata (CC0): centrales con potencia (P2109) que OSM no tenga (ni por su etiqueta wikidata ni a menos de 2 km
//     con la misma tecnología), y la potencia de las de OSM que no la traen pero enlazan a Wikidata.
//  3) Red Eléctrica (apidatos): potencia instalada por tecnología del último mes, para decir cuánto falta en el mapa.
//  4) OpenStreetMap: líneas de 400 y 220 kV (power=line), simplificadas, para el fondo del mapa.
// Ninguna de las dos bases es un registro oficial: la página dice qué parte de lo instalado está en el mapa.
// → public/energia/data/centrales.json y public/energia/data/red.json; registro en fuentes/centrales-log.json
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos; datos abiertos)'
const espera = (ms) => new Promise(r => setTimeout(r, ms))
const log = { osm: {}, wikidata: {}, ree: {}, red: {} }
const enEspaña = (lon, lat) => !(lat < 27 || lat > 44.5 || lon < -18.5 || lon > 4.6)

// ── Overpass ───────────────────────────────────────────────────────────────────────────────────
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
async function overpass(q, etiqueta) {
  for (let i = 0; i < OVERPASS.length * 3; i++) {
    const url = OVERPASS[i % OVERPASS.length]
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': UA }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(900000) })
      const t = await r.text()
      if (!r.ok || !t.trimStart().startsWith('{')) throw new Error(`HTTP ${r.status} ${t.slice(0, 160).replace(/\s+/g, ' ')}`)
      const j = JSON.parse(t)
      if (j.remark && !j.elements?.length) throw new Error('remark ' + j.remark.slice(0, 160))
      console.log(`Overpass ${etiqueta}: ${j.elements.length} elementos de ${new URL(url).host}`)
      return j.elements
    } catch (e) { console.log(`Overpass ${etiqueta} (${new URL(url).host}):`, e.message); (log.osm.errores ??= []).push(`${etiqueta} ${new URL(url).host}: ${e.message.slice(0, 120)}`); await espera(30000 + 15000 * Math.floor(i / OVERPASS.length)) }
  }
  return null
}
const AREA = 'area["ISO3166-1"="ES"][admin_level=2]->.es;'

/** «49,5 MW», «2.5 MWp», «200 kW», «1 GW» → MW (null si no se entiende o es «yes»). */
function mwDe(s) {
  if (!s) return null
  const m = String(s).replace(/(\d)\.(\d{3})(?!\d)(?=\s*[kMG]?W)/g, '$1$2').replace(',', '.').match(/([\d.]+)\s*(GW|MW|kW|W)/i)
  if (!m) return null
  const v = parseFloat(m[1]) * ({ gw: 1000, mw: 1, kw: 1e-3, w: 1e-6 }[m[2].toLowerCase()])
  return Number.isFinite(v) && v > 0 && v < 10000 ? v : null
}
function tecOSM(t) {
  const f = (t['plant:source'] ?? t['generator:source'] ?? '').toLowerCase().split(/[;,]/)[0].trim(), n = t.name ?? ''
  if (f === 'nuclear') return 'nuclear'
  if (f === 'hydro' || /hidroel|bombeo|salto|presa/i.test(n) && !f) return 'hidraulica'
  if (f === 'wind') return 'eolica'
  if (f === 'solar') return 'solar'
  if (f === 'coal' || f === 'lignite') return 'carbon'
  if (f === 'gas') return /ciclo combinado|combined cycle|\bccgt?\b/i.test(n) ? 'ciclo' : 'termica'
  if (['oil', 'diesel', 'gasoil', 'fuel_oil'].includes(f)) return 'termica'
  if (['biomass', 'biogas', 'waste', 'biofuel'].includes(f)) return 'biomasa'
  return 'otra'
}

// ── 1) OSM: centrales ─────────────────────────────────────────────────────────────────────────
const osmEls = await overpass(`[out:json][timeout:600];${AREA}nwr["power"="plant"](area.es);out center tags;`, 'centrales')
const osm = []
for (const e of osmEls ?? []) {
  const t = e.tags ?? {}, lon = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat
  if (lon == null || !enEspaña(lon, lat)) continue
  const mw = mwDe(t['plant:output:electricity'])
  osm.push({ id: `osm-${e.type[0]}${e.id}`, n: t['name:es'] ?? t.name ?? null, lon: +lon.toFixed(4), lat: +lat.toFixed(4), mw, tec: tecOSM(t), desde: (t.start_date ?? '').match(/\d{4}/)?.[0] ?? null, wd: t.wikidata ?? null, op: t.operator ?? null })
}
log.osm.plantas = osm.length; log.osm.conPotencia = osm.filter(c => c.mw).length

// ── 2) Wikidata ───────────────────────────────────────────────────────────────────────────────
const Q = `
SELECT ?item ?itemLabel ?coord ?amount ?unit (GROUP_CONCAT(DISTINCT ?typeLabel; separator="|") AS ?tipos) (MIN(?inicio) AS ?desde) WHERE {
  ?item wdt:P31/wdt:P279* wd:Q159719 ; wdt:P17 wd:Q29 ; wdt:P625 ?coord .
  ?item p:P2109/psv:P2109 [ wikibase:quantityAmount ?amount ; wikibase:quantityUnit ?unit ] .
  OPTIONAL { ?item wdt:P31 ?type . ?type rdfs:label ?typeLabel . FILTER(LANG(?typeLabel) IN ("es", "en")) }
  OPTIONAL { ?item wdt:P729 ?inicio }
  FILTER NOT EXISTS { ?item wdt:P576 ?fin . FILTER(?fin < NOW()) }
  FILTER NOT EXISTS { ?item wdt:P3999 ?cierre . FILTER(?cierre < NOW()) }
  FILTER NOT EXISTS { ?item wdt:P730 ?retiro . FILTER(?retiro < NOW()) }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
}
GROUP BY ?item ?itemLabel ?coord ?amount ?unit`
const UNIDAD = { Q6982035: 1, Q3907838: 1e-3, Q11597: 1e-6, Q3955: 1e-6, Q15106259: 1e3, Q25269: 1e-6 }
const TEC = [
  ['nuclear', /nuclear/i], ['hidraulica', /hidroel|hydroel|hydro|bombeo|pumped|hidráulic/i], ['eolica', /eólic|eolic|wind/i],
  ['solar', /solar|fotovolt|photovolt|termosolar/i], ['ciclo', /ciclo combinado|combined.cycle/i], ['carbon', /carbón|carbon|coal|lignit/i],
  ['biomasa', /biomas|biogas|residu|waste|incinera/i], ['termica', /térmica|termica|thermal|fuel|diésel|diesel|gas/i], ['otra', /./],
]
const wd = new Map()
try {
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(Q), { headers: { accept: 'application/sparql-results+json', 'user-agent': UA }, signal: AbortSignal.timeout(170000) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const j = await r.json()
  for (const b of j.results.bindings) {
    const id = b.item.value.split('/').pop(), f = UNIDAD[b.unit?.value.split('/').pop()]
    if (f == null) continue
    const mw = +b.amount.value * f, m = b.coord.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/)
    if (!m || !(mw > 0)) continue
    const lon = +m[1], lat = +m[2]
    if (!enEspaña(lon, lat)) continue
    const tipos = b.tipos?.value ?? '', nombre = b.itemLabel.value
    const tec = (TEC.find(([t, re]) => t !== 'otra' && re.test(tipos)) ?? TEC.find(([, re]) => re.test(nombre)))[0]
    const prev = wd.get(id)
    if (prev && prev.mw >= mw) continue
    wd.set(id, { id, n: /^Q\d+$/.test(nombre) ? null : nombre, lon: +lon.toFixed(4), lat: +lat.toFixed(4), mw, tec, desde: b.desde?.value?.slice(0, 4) ?? null })
  }
  log.wikidata.centrales = wd.size
} catch (e) { log.wikidata.error = e.message; console.log('Wikidata:', e.message) }

// ── Unir ──────────────────────────────────────────────────────────────────────────────────────
const km = (a, b) => { const x = (b.lon - a.lon) * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180), y = b.lat - a.lat; return Math.hypot(x, y) * 111.2 }
// Techo verosímil por tecnología (la mayor de España de cada tipo, con holgura). En OSM a veces se apuntan kW como MW:
// por encima del techo, se toma la potencia de Wikidata si la confirma; si no, se entiende que eran kW.
const TECHO = { nuclear: 2200, hidraulica: 1300, eolica: 400, solar: 700, ciclo: 2000, carbon: 1500, termica: 1000, biomasa: 100, otra: 200 }
const CERRADA = /\b(cerrad[ao]|clausurad[ao]|desmantelad[ao]|antigua|abandonad[ao]|en ruinas?)\b/i
log.corregidas = []
const usados = new Set(), centrales = []
for (const c of osm) {
  let w = c.wd ? wd.get(c.wd) : null
  if (w) usados.add(w.id)
  if (CERRADA.test(c.n ?? '')) continue
  let tec = c.tec === 'otra' && w ? w.tec : c.tec, mw = c.mw ?? w?.mw ?? null
  if (!mw) continue
  if (tec === 'termica' && mw >= 350) tec = 'ciclo' // gas grande sin decir «ciclo combinado»: casi siempre lo es
  // las hidráulicas de más de 300 MW son pocas y todas están en Wikidata: sin su confirmación, eran kW
  if (mw > TECHO[tec] || (tec === 'hidraulica' && mw > 300)) {
    w ??= [...wd.values()].find(x => x.tec === tec && km(x, c) < 3)
    const antes = mw
    if (w && w.mw > mw * 0.6 && w.mw < mw * 1.6) usados.add(w.id) // Wikidata confirma la cifra: se queda
    else if (w && w.mw <= TECHO[tec] * 1.1 && w.mw > mw / 50) { mw = w.mw; usados.add(w.id) } else mw = mw / 1000
    if (mw !== antes) log.corregidas.push(`${c.n} ${tec}: ${antes} → ${Math.round(mw * 10) / 10}`)
  }
  if (mw < 1) continue
  centrales.push({ id: c.id, n: c.n ?? w?.n ?? null, lon: c.lon, lat: c.lat, mw: Math.round(mw * 10) / 10, tec, desde: c.desde ?? w?.desde ?? null, ...(c.wd ? { wd: c.wd } : {}) })
}
// el mismo sitio dibujado dos veces (un edificio y su recinto): mismo nombre y tecnología a menos de 1,5 km
for (let i = centrales.length - 1; i >= 0; i--) {
  const a = centrales[i]
  if (!a.n) continue
  const j = centrales.findIndex((b, k) => k !== i && b.n === a.n && b.tec === a.tec && km(a, b) < 1.5)
  if (j >= 0) { if (centrales[j].mw < a.mw) centrales[j] = { ...a }; centrales.splice(i, 1); (log.duplicadas ??= []).push(a.n) }
}
let deWd = 0
for (const w of wd.values()) {
  if (usados.has(w.id) || w.mw < 1 || CERRADA.test(w.n ?? '') || w.mw > TECHO[w.tec] * 1.1) continue
  if (centrales.some(c => c.tec === w.tec && km(c, w) < 2)) continue
  centrales.push({ id: w.id, n: w.n, lon: w.lon, lat: w.lat, mw: Math.round(w.mw * 10) / 10, tec: w.tec, desde: w.desde, wd: w.id }); deWd++
}
centrales.sort((a, b) => b.mw - a.mw)
log.unidas = { total: centrales.length, soloWikidata: deWd, porTec: {} }
for (const c of centrales) { const t = (log.unidas.porTec[c.tec] ??= { n: 0, mw: 0 }); t.n++; t.mw = Math.round(t.mw + c.mw) }

// ── 3) Red Eléctrica: potencia instalada ──────────────────────────────────────────────────────
let instalada = null
for (const [desde, hasta] of (() => { const h = new Date(), a = h.getUTCFullYear(); return [[`${a}-01-01T00:00`, h.toISOString().slice(0, 10) + 'T23:59'], [`${a - 1}-01-01T00:00`, `${a - 1}-12-31T23:59`]] })()) {
  try {
    const r = await fetch(`https://apidatos.ree.es/es/datos/generacion/potencia-instalada?start_date=${desde}&end_date=${hasta}&time_trunc=month`, { headers: { accept: 'application/json', 'user-agent': UA }, signal: AbortSignal.timeout(60000) })
    const t = await r.text()
    if (!r.ok || !t.trimStart().startsWith('{')) throw new Error('HTTP ' + r.status + ' ' + t.slice(0, 120))
    const j = JSON.parse(t), tec = {}
    let mes = null
    for (const it of j.included ?? []) {
      const at = it.attributes ?? {}, v = at.values?.at(-1)
      if (!v || /total/i.test(at.title)) continue
      tec[at.title] = Math.round(v.value); if (!mes || v.datetime.slice(0, 7) > mes) mes = v.datetime.slice(0, 7)
    }
    if (Object.keys(tec).length) { instalada = { mes, tec }; log.ree = instalada; break }
  } catch (e) { (log.ree.errores ??= []).push(`${desde.slice(0, 4)}: ${e.message.slice(0, 140)}`); console.log('REE potencia instalada', desde.slice(0, 4), e.message.slice(0, 140)) }
  await espera(1500)
}

// sin Red Eléctrica: capacidad instalada de Eurostat (nrg_inf_epc, anual), la mayor cifra de cada combustible (= el total)
if (!instalada) {
  try {
    const r = await fetch('https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nrg_inf_epc?geo=ES&unit=MW&lastTimePeriod=1&lang=en', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(90000) })
    if (!r.ok) throw new Error('HTTP ' + r.status)
    const j = await r.json(), ids = j.id, size = j.size, dimS = ids.indexOf('siec'), dimT = ids.indexOf('time')
    const cods = Object.entries(j.dimension.siec.category.index).sort((a, b) => a[1] - b[1]).map(([c]) => c)
    const max = {}
    for (const [k, v] of Object.entries(j.value)) {
      let rest = +k, idx = []
      for (let d = ids.length - 1; d >= 0; d--) { idx[d] = rest % size[d]; rest = Math.floor(rest / size[d]) }
      const c = cods[idx[dimS]]; if (v != null && (max[c] == null || v > max[c])) max[c] = v
    }
    const año = Object.keys(j.dimension.time.category.index)[0]
    const suma = (...cs) => cs.reduce((a, c) => a + (max[c] ?? 0), 0)
    const tec = {
      nuclear: suma('N9000'), hidraulica: max.RA100 ?? suma('RA110', 'RA120', 'RA130'), eolica: max.RA300 ?? suma('RA310', 'RA320'),
      solar: max.RA400 ?? suma('RA410', 'RA420'), carbon: max['C0000X0350-0370'] ?? max.C0000 ?? 0, ciclo: max.G3000 ?? 0, termica: max.O4000XBIO ?? max.O4000 ?? 0,
      biomasa: Math.max(0, ...Object.entries(max).filter(([c]) => /^(R5|W6)/.test(c)).map(([, v]) => v)), // el agregado es el mayor
    }
    for (const k of Object.keys(tec)) tec[k] = Math.round(tec[k]); for (const k of Object.keys(tec)) if (!tec[k]) delete tec[k]
    log.eurostat = { año, codigos: max }
    if (Object.keys(tec).length >= 4) instalada = { mes: año + '-12', fuente: 'eurostat', tec }
  } catch (e) { log.eurostat = { error: e.message }; console.log('Eurostat nrg_inf_epc:', e.message) }
} else instalada.fuente = 'ree'

const dir = here('../public/energia/data/')
mkdirSync(dir, { recursive: true })
// sin OSM, solo Wikidata: no se pisa la descarga buena anterior (solo se pone al día la potencia instalada)
if (osmEls && centrales.length > 300) writeFileSync(dir + 'centrales.json', JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), fuentes: { osm: osm.length > 0, wikidata: wd.size > 0 }, instalada, centrales }))
else if (instalada && existsSync(dir + 'centrales.json')) { const v = JSON.parse(readFileSync(dir + 'centrales.json', 'utf8')); writeFileSync(dir + 'centrales.json', JSON.stringify({ ...v, instalada })) }

// ── 4) OSM: red de 400 y 220 kV ───────────────────────────────────────────────────────────────
/** Douglas-Peucker en grados (tolerancia ~ 300 m) y tres decimales. */
function simplifica(pts, tol = 0.003) {
  if (pts.length < 3) return pts
  const out = [], pila = [[0, pts.length - 1]], keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1
  while (pila.length) {
    const [a, b] = pila.pop(); let max = 0, idx = -1
    const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1e-12
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L; if (d > max) { max = d; idx = i } }
    if (max > tol) { keep[idx] = 1; pila.push([a, idx], [idx, b]) }
  }
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i])
  return out
}
const lineas = await overpass(`[out:json][timeout:900];${AREA}way["power"="line"]["voltage"~"(^|;)(400000|380000|220000)(;|$)"](area.es);out geom;`, 'red')
if (lineas?.length > 200) {
  const red = { 400: [], 220: [] }
  let km400 = 0, km220 = 0
  for (const e of lineas) {
    const v = /400000|380000/.test(e.tags?.voltage ?? '') ? 400 : 220
    const g = (e.geometry ?? []).filter(Boolean).map(p => [p.lon, p.lat])
    if (g.length < 2) continue
    let L = 0; for (let i = 1; i < g.length; i++) L += km({ lon: g[i - 1][0], lat: g[i - 1][1] }, { lon: g[i][0], lat: g[i][1] })
    if (v === 400) km400 += L; else km220 += L
    red[v].push(simplifica(g).map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]))
  }
  log.red = { tramos400: red[400].length, tramos220: red[220].length, km400: Math.round(km400), km220: Math.round(km220) }
  writeFileSync(dir + 'red.json', JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), km: { 400: Math.round(km400), 220: Math.round(km220) }, lineas: red }))
}

mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/centrales-log.json'), JSON.stringify({ ...log, mayores: centrales.slice(0, 20).map(c => `${c.n} ${c.tec} ${c.mw}`) }, null, 1))
console.log('Centrales:', JSON.stringify(log.unidas), '· REE:', JSON.stringify(log.ree).slice(0, 300), '· red:', JSON.stringify(log.red))
