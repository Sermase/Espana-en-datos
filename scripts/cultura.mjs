// Cultura: patrimonio mundial, museos, cuánto vamos al cine o al teatro, las ciudades y el empleo cultural.
// Wikidata (CC0): bienes Patrimonio de la Humanidad de España (año de inscripción y punto), museos con coordenadas y visitantes declarados.
// Eurostat: participación cultural por actividad y edad, España y UE (ilc_scp03), empleo cultural (cult_emp_sex),
// cines, museos, teatros y bibliotecas de las ciudades españolas (urb_ctour, Auditoría Urbana).
// Escribe public/cultura/data/cultura.json, resumen.cultura y fuentes/cultura-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/cultura/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function get(u, t = 180, h = {}) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: { ...UA, ...h }, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json() }
    catch (e) { if (i === 2) throw e; await espera(5000 * (i + 1)) }
  }
}
const EST = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
async function est(nombre, code, q) {
  const d = await get(`${EST}${code}?lang=en&${q}`)
  const ids = d.id, cats = ids.map(k => Object.keys(d.dimension[k].category.index)), size = d.size
  const filas = []
  for (const [k, v] of Object.entries(d.value ?? {})) { let i = +k; const f = { v }; for (let j = ids.length - 1; j >= 0; j--) { f[ids[j]] = cats[j][i % size[j]]; i = Math.floor(i / size[j]) } filas.push(f) }
  log[nombre] = { filas: filas.length }
  return { filas, etiquetas: Object.fromEntries(ids.map(k => [k, d.dimension[k].category.label])) }
}
const sparql = async (q) => (await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), 150, { accept: 'application/sparql-results+json' })).results.bindings
const coord = (s) => { const m = s?.match(/Point\(([-\d.]+) ([-\d.]+)\)/); return m ? [Math.round(+m[1] * 1e4) / 1e4, Math.round(+m[2] * 1e4) / 1e4] : null }
const qid = (u) => u.split('/').pop()
const datos = { fecha: new Date().toISOString().slice(0, 10) }

// 1) Patrimonio de la Humanidad: un bien por código de la UNESCO (sin sus partes), con año de inscripción
try {
  const b = await sparql(`SELECT ?i ?iLabel ?wid ?ini ?c WHERE { ?i wdt:P1435 wd:Q9259; wdt:P17 wd:Q29; wdt:P757 ?wid. FILTER(!CONTAINS(?wid, "-"))
    OPTIONAL { ?i p:P1435 [ps:P1435 wd:Q9259; pq:P580 ?ini] } OPTIONAL { ?i wdt:P625 ?c } SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }`)
  const m = new Map()
  for (const x of b) {
    const id = x.wid.value.replace(/\D+$/, ''); const p = m.get(id) ?? { id, n: x.iLabel.value, año: null, xy: null }
    const a = x.ini ? +x.ini.value.slice(0, 4) : null; if (a && (!p.año || a < p.año)) p.año = a
    p.xy ??= coord(x.c?.value); m.set(id, p)
  }
  datos.unesco = [...m.values()].filter(p => p.xy && !/^Q\d+$/.test(p.n)).sort((a, b) => (a.año ?? 9999) - (b.año ?? 9999))
  log.unesco = datos.unesco.length
} catch (e) { log.avisos.push('unesco: ' + e.message) }
await espera(2000)

// 2) Museos con coordenadas (para el mapa) y visitantes declarados (para el ranking)
try {
  const b = await sparql(`SELECT DISTINCT ?i ?iLabel ?c WHERE { ?i wdt:P31/wdt:P279* wd:Q33506; wdt:P17 wd:Q29; wdt:P625 ?c. SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }`)
  const m = new Map()
  for (const x of b) { const id = qid(x.i.value); if (m.has(id) || /^Q\d+$/.test(x.iLabel.value)) continue; const xy = coord(x.c.value); if (xy && xy[1] > 27 && xy[1] < 44.5 && xy[0] > -18.5 && xy[0] < 4.5) m.set(id, [x.iLabel.value, ...xy]) }
  datos.museos = [...m.entries()].map(([id, v]) => [id, ...v])
  log.museos = datos.museos.length
} catch (e) { log.avisos.push('museos: ' + e.message) }
await espera(2000)
try {
  const b = await sparql(`SELECT ?i ?iLabel ?v ?t WHERE { ?i wdt:P31/wdt:P279* wd:Q33506; wdt:P17 wd:Q29; p:P1174 [ps:P1174 ?v; pq:P585 ?t]. SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }`)
  const m = new Map()
  for (const x of b) { const id = qid(x.i.value), a = +x.t.value.slice(0, 4), v = +x.v.value; const p = m.get(id); if (!p || a > p.año || (a === p.año && v > p.v)) m.set(id, { id, n: x.iLabel.value, v, año: a }) }
  // Solo cifras recientes: un museo con un dato de hace diez años no se compara con otro de ayer
  const max = Math.max(...[...m.values()].map(p => p.año))
  datos.visitas = [...m.values()].filter(p => p.año >= max - 3 && p.v > 0 && !/^Q\d+$/.test(p.n)).sort((a, b) => b.v - a.v).slice(0, 25)
  log.visitas = datos.visitas.map(p => `${p.n} ${p.v} ${p.año}`)
} catch (e) { log.avisos.push('visitas: ' + e.message) }

// 3) Participación cultural (porcentaje que fue al menos una vez en 12 meses), España y UE, por edad
try {
  const { filas, etiquetas } = await est('participa', 'ilc_scp03', 'geo=ES&geo=EU27_2020&sex=T&isced11=TOTAL&frequenc=GE1&unit=PC')
  const t = [...new Set(filas.map(f => f.time))].sort().at(-1)
  const ACT = { AC521: 'Cine', AC522A: 'Espectáculos en vivo', AC523H: 'Monumentos y museos', AC525: 'Eventos deportivos' }
  const EDAD = ['Y16-24', 'Y25-34', 'Y35-49', 'Y50-64', 'Y65-74', 'Y_GE75', 'Y_GE16']
  datos.participa = { año: t, actividades: Object.entries(ACT).map(([id, n]) => ({ id, n })), edades: EDAD.filter(e => filas.some(f => f.age === e)).map(e => ({ id: e, n: e === 'Y_GE16' ? 'Todos' : etiquetas.age[e].replace('From ', 'De ').replace(' to ', ' a ').replace(' years', ' años').replace(' or over', ' o más') })),
    v: Object.fromEntries(['ES', 'EU27_2020'].map(g => [g, Object.fromEntries(Object.keys(ACT).map(a => [a, Object.fromEntries(EDAD.map(e => [e, filas.find(f => f.geo === g && f.acl00 === a && f.age === e && f.time === t)?.v ?? null]))]))])) }
} catch (e) { log.avisos.push('participa: ' + e.message) }

// 4) Empleo cultural, España y UE
try {
  const { filas } = await est('empleo', 'cult_emp_sex', 'geo=ES&geo=EU27_2020&sex=T')
  const ts = [...new Set(filas.map(f => f.time))].sort()
  const s = (g, u) => ts.map(t => filas.find(f => f.geo === g && f.unit === u && f.time === t)?.v ?? null)
  datos.empleo = { años: ts, miles: s('ES', 'THS_PER'), pct: s('ES', 'PC_EMP'), pctUE: s('EU27_2020', 'PC_EMP') }
} catch (e) { log.avisos.push('empleo: ' + e.message) }

// 5) Ciudades: el último dato de cada indicador en cada ciudad española
try {
  const IND = { CR1007V: 'Visitantes de museos', CR1005V: 'Espectadores de cine', CR1003I: 'Butacas de cine por 1.000 habitantes', CR1008V: 'Teatros', CR1010V: 'Bibliotecas públicas' }
  const { filas, etiquetas } = await est('ciudades', 'urb_ctour', Object.keys(IND).map(k => 'indic_ur=' + k).join('&') + '&sinceTimePeriod=2010')
  const es = filas.filter(f => /^ES\d{3}C\d?$/.test(f.cities))
  datos.ciudades = Object.entries(IND).map(([id, n]) => {
    const m = new Map(); for (const f of es.filter(x => x.indic_ur === id)) { const p = m.get(f.cities); if (!p || f.time > p.año) m.set(f.cities, { id: f.cities, n: etiquetas.cities[f.cities].replace(/ \(greater city\)/, ''), v: f.v, año: f.time }) }
    return { id, n, filas: [...m.values()].filter(p => p.v > 0).sort((a, b) => b.v - a.v) }
  }).filter(x => x.filas.length >= 5)
  log.ciudades = datos.ciudades.map(c => `${c.n}: ${c.filas.length}`)
} catch (e) { log.avisos.push('ciudades: ' + e.message) }

writeFileSync(here('../public/cultura/data/cultura.json'), JSON.stringify(datos))
try {
  const R = here('../src/resumen.json'), r = existsSync(R) ? JSON.parse(readFileSync(R, 'utf8')) : {}
  const cine = datos.participa ? datos.participa.v.ES.AC521.Y_GE16 : null
  r.cultura = { unesco: datos.unesco?.length ?? null, museos: datos.museos?.length ?? null, cinePct: cine, cineAño: datos.participa?.año ?? null, unescoAños: datos.unesco?.map(p => p.año) ?? [] }
  writeFileSync(R, JSON.stringify(r, null, 1) + '\n'); log.resumen = r.cultura
} catch (e) { log.avisos.push('resumen: ' + e.message) }
writeFileSync(here('../fuentes/cultura-log.json'), JSON.stringify(log, null, 1))
console.log('ok', log.avisos)
