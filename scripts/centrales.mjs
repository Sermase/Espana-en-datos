// Centrales eléctricas de España con coordenadas y potencia, de Wikidata (CC0), para el mapa holográfico de Energía.
// Una fila por central: nombre, tecnología (por el tipo de Wikidata), potencia en MW (P2109, pasada a MW por su unidad),
// año de puesta en marcha (P729) si lo tiene. Sin las cerradas (P576 o P3999 en el pasado).
// Wikidata no es un registro oficial: faltan centrales y algunas potencias están desfasadas; la página lo dice.
// → public/energia/data/centrales.json
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))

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

// unidades de potencia en Wikidata → factor a MW
const UNIDAD = { Q6982035: 1, Q3907838: 1e-3, Q11597: 1e-6, Q3955: 1e-6, Q15106259: 1e3, Q25269: 1e-6 }
const TEC = [
  ['nuclear', /nuclear/i], ['hidraulica', /hidroel|hydroel|hydro|bombeo|pumped|hidráulic/i], ['eolica', /eólic|eolic|wind/i],
  ['solar', /solar|fotovolt|photovolt|termosolar/i], ['ciclo', /ciclo combinado|combined.cycle|gas/i], ['carbon', /carbón|carbon|coal|lignit/i],
  ['biomasa', /biomas|biogas|residu|waste|incinera/i], ['termica', /térmica|termica|thermal|fuel|diésel|diesel/i], ['otra', /./],
]
const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(Q), {
  headers: { accept: 'application/sparql-results+json', 'user-agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos; datos abiertos)' },
  signal: AbortSignal.timeout(170000),
})
if (!r.ok) { console.log('Centrales: Wikidata respondió', r.status); process.exit(0) }
const j = await r.json(), log = { filas: j.results.bindings.length, sinUnidad: 0, tecnologias: {} }
const porId = new Map()
for (const b of j.results.bindings) {
  const id = b.item.value.split('/').pop(), u = b.unit?.value.split('/').pop(), f = UNIDAD[u]
  if (f == null) { log.sinUnidad++; continue }
  const mw = +b.amount.value * f
  const m = b.coord.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/); if (!m || !(mw > 0)) continue
  const lon = +m[1], lat = +m[2]
  if (lat < 27 || lat > 44.5 || lon < -18.5 || lon > 4.6) continue
  const tipos = b.tipos?.value ?? '', nombre = b.itemLabel.value, tec = (TEC.find(([t, re]) => t !== 'otra' && re.test(tipos)) ?? TEC.find(([, re]) => re.test(nombre)))[0]
  const prev = porId.get(id) // varias potencias (ampliaciones): la mayor
  if (prev && prev.mw >= mw) continue
  porId.set(id, { id, n: b.itemLabel.value, lon: +lon.toFixed(4), lat: +lat.toFixed(4), mw: Math.round(mw * 10) / 10, tec, desde: b.desde?.value?.slice(0, 4) ?? null })
}
const centrales = [...porId.values()].filter(c => !/^Q\d+$/.test(c.n) && c.mw >= 1).sort((a, b) => b.mw - a.mw)
for (const c of centrales) log.tecnologias[c.tec] = (log.tecnologias[c.tec] ?? 0) + 1
mkdirSync(here('../public/energia/data'), { recursive: true })
if (centrales.length > 50) writeFileSync(here('../public/energia/data/centrales.json'), JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), centrales }))
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/centrales-log.json'), JSON.stringify({ ...log, mayores: centrales.slice(0, 15).map(c => `${c.n} ${c.tec} ${c.mw}`) }, null, 1))
console.log(`Centrales: ${centrales.length} con potencia ·`, JSON.stringify(log.tecnologias), '· mayores:', centrales.slice(0, 6).map(c => `${c.n} (${c.tec}, ${c.mw} MW)`).join(', '))
