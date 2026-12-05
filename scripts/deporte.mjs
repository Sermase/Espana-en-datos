// Deporte: las medallas de España en cada Juegos Olímpicos (Wikipedia en inglés, «Spain at the Olympics», CC BY-SA 4.0;
// una fila solo vale si oro + plata + bronce = total), los estadios con su aforo (Wikidata, CC0) y el empleo en el deporte
// (Eurostat sprt_emp_sex). Escribe public/deporte/data/deporte.json, resumen.deporte y fuentes/deporte-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/deporte/data'), { recursive: true })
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

// 1) Medallas por Juegos
try {
  const r = await fetch('https://en.wikipedia.org/w/index.php?action=raw&title=Spain_at_the_Olympics', { headers: UA, signal: AbortSignal.timeout(60000) })
  const t = await r.text()
  log.raw = t.slice(Math.max(0, t.search(/Medals by Summer Games/i) - 100), t.search(/Medals by Summer Games/i) + 3500)
  const juegos = { verano: [], invierno: [] }
  // cada tabla de medallas: se mira la sección en la que está (verano o invierno) por el texto anterior
  const tablas = [...t.matchAll(/\{\|[\s\S]*?\n\|\}/g)]
  for (const m of tablas) {
    const antes = t.slice(Math.max(0, m.index - 600), m.index)
    const tipo = /winter/i.test(antes.split('\n').filter(l => /^=+/.test(l)).at(-1) ?? '') ? 'invierno' : /summer/i.test(antes.split('\n').filter(l => /^=+/.test(l)).at(-1) ?? '') ? 'verano' : null
    if (!tipo) continue
    for (const fila of m[0].split(/\n\|-/)) {
      const año = fila.match(/\b(18|19|20)\d\d\b/)?.[0]; if (!año) continue
      const celdas = fila.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1').replace(/\{\{[^}]*\}\}/g, ' ').split(/\|\||\n[|!]/).map(c => c.replace(/^[^|]*\|(?!\|)/, '').trim())
      const nums = celdas.map(c => c.replace(/[,\s]/g, '')).filter(c => /^\d+$/.test(c)).map(Number).filter(n => n !== +año)
      // busca cuatro números seguidos con oro + plata + bronce = total
      for (let i = 0; i + 3 < nums.length; i++) {
        const [o, p, b, tot] = nums.slice(i, i + 4)
        if (o + p + b === tot && tot < 100) { const sede = (fila.match(/\b(?:18|19|20)\d\d (?:Summer|Winter) Olympics\|([^\]]+)\]\]/) ?? fila.match(/\b(?:18|19|20)\d\d\s+([A-Z][A-Za-z .-]+)/))?.[1]?.trim() ?? null; juegos[tipo].push({ año: +año, sede, deportistas: i > 0 ? nums[i - 1] : null, oro: o, plata: p, bronce: b }); break }
      }
    }
  }
  for (const k of Object.keys(juegos)) { const v = new Map(); for (const j of juegos[k]) if (!v.has(j.año)) v.set(j.año, j); juegos[k] = [...v.values()].sort((a, b) => a.año - b.año) }
  datos.medallas = juegos
  log.medallas = { verano: juegos.verano.length, invierno: juegos.invierno.length, ejemplo: juegos.verano.slice(-3) }
  // medallas por deporte (tabla «by sport»): nombre del deporte y cuatro números que cuadren
  const deportes = []
  const sec = t.split(/\n==+\s*Medals by sports?\s*==+/i)[1]?.split(/\n==[^=]/)[0] ?? ''
  for (const fila of sec.split(/\n\|-/)) {
    const nombre = fila.match(/\{\{\s*(?:ill\|)?([A-Z][A-Za-z ]+?)\s*(?:\||\}\})/)?.[1] ?? fila.match(/\[\[(?:[^\]|]*\|)?([A-Z][A-Za-z ]+)\]\]/)?.[1]
    const nums = fila.replace(/\{\{[^}]*\}\}/g, ' ').split(/\|\||\n\|/).map(c => c.replace(/^[^|]*\|(?!\|)/, '').replace(/[,\s]/g, '')).filter(c => /^\d+$/.test(c)).map(Number)
    for (let i = 0; i + 3 < nums.length; i++) { const [o, p, b, tot] = nums.slice(i, i + 4); if (o + p + b === tot && nombre && !/total/i.test(nombre)) { deportes.push({ n: nombre.trim(), oro: o, plata: p, bronce: b }); break } }
  }
  datos.deportes = deportes
  log.deportes = deportes.length
} catch (e) { log.avisos.push('medallas: ' + e.message) }
await espera(1000)

// 2) Estadios con aforo (Wikidata)
try {
  const q = `SELECT ?s ?sLabel ?cap ?c ?equipoLabel WHERE { ?s wdt:P31/wdt:P279* wd:Q483110; wdt:P17 wd:Q29; wdt:P1083 ?cap; wdt:P625 ?c. FILTER(?cap >= 5000) OPTIONAL { ?s wdt:P466 ?equipo } SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". } }`
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...UA, accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(120000) })
  const b = (await r.json()).results.bindings
  const m = new Map()
  for (const x of b) {
    const id = x.s.value.split('/').pop(), n = x.sLabel.value; if (/^Q\d+$/.test(n)) continue
    const c = x.c.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/); if (!c) continue
    const cap = Math.round(+x.cap.value), p = m.get(id)
    if (!p) m.set(id, { id, n, cap, lon: +(+c[1]).toFixed(4), lat: +(+c[2]).toFixed(4), equipos: x.equipoLabel?.value && !/^Q\d+$/.test(x.equipoLabel.value) ? [x.equipoLabel.value] : [] })
    else { if (cap > p.cap) p.cap = cap; if (x.equipoLabel?.value && !/^Q\d+$/.test(x.equipoLabel.value) && !p.equipos.includes(x.equipoLabel.value) && p.equipos.length < 3) p.equipos.push(x.equipoLabel.value) }
  }
  datos.estadios = [...m.values()].filter(e => e.lat > 27 && e.lat < 44.5 && e.cap < 120000).sort((a, b) => b.cap - a.cap)
  log.estadios = datos.estadios.length
} catch (e) { log.avisos.push('estadios: ' + e.message) }
await espera(1000)

// 3) Empleo en el deporte, % del empleo total, todos los países
try {
  const { filas } = await est('empleo', 'sprt_emp_sex', 'sex=T&unit=PC_EMP', ['nace_r2', 'isco08'])
  const años = añosDe(filas, 2011)
  datos.empleo = { años, series: porPais(filas.filter(f => (!f.nace_r2 || f.nace_r2 === 'TOTAL') && (!f.isco08 || f.isco08 === 'TOTAL')), años), nombres: PAIS }
} catch (e) { log.avisos.push('empleo: ' + e.message) }

writeFileSync(here('../public/deporte/data/deporte.json'), JSON.stringify(datos))
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const v = datos.medallas?.verano ?? [], iv = datos.medallas?.invierno ?? []
  const sum = (l) => l.reduce((a, j) => a + j.oro + j.plata + j.bronce, 0)
  r.deporte = { medallas: sum(v) + sum(iv), oros: v.reduce((a, j) => a + j.oro, 0) + iv.reduce((a, j) => a + j.oro, 0), ultimos: v.at(-1) ? [v.at(-1).año, v.at(-1).oro + v.at(-1).plata + v.at(-1).bronce] : null, serie: v.slice(-14).map(j => [j.oro, j.plata, j.bronce]) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/deporte-log.json'), JSON.stringify(log, null, 1))
console.log('deporte', log.medallas, log.estadios, log.avisos)
