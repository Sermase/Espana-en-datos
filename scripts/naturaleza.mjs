// Naturaleza: espacios protegidos, bosques y de qué está cubierto el suelo.
// Wikipedia (CC BY-SA): lista de parques nacionales con año y superficie; Wikidata (CC0): sus puntos y las reservas de la biosfera.
// Eurostat: superficie protegida terrestre y marina de cada país (env_bio4), bosque y otras tierras arboladas (for_area),
// cubierta del suelo por región NUTS 2 (lan_lcv_ovw, encuesta LUCAS) e índice de aves comunes ligadas al campo (env_bio2).
// Escribe public/naturaleza/data/naturaleza.json, resumen.naturaleza y fuentes/naturaleza-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/naturaleza/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function get(u, t = 150, h = {}) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: { ...UA, ...h }, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json() }
    catch (e) { if (i === 2) throw e; await espera(4000 * (i + 1)) }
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
const sparql = async (q) => (await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), 120, { accept: 'application/sparql-results+json' })).results.bindings
const año = (s) => (s ? +s.slice(0, 4) : null)
const coord = (s) => { const m = s?.match(/Point\(([-\d.]+) ([-\d.]+)\)/); return m ? [+m[1], +m[2]] : null }
const HA = { Q35852: 1, Q712226: 100, Q25343: 1e-4, Q232291: 258.999 } // hectárea, km², m², milla²
const datos = { fecha: new Date().toISOString().slice(0, 10) }

// 1) Parques nacionales: la lista, el año de declaración y la superficie salen de la tabla del artículo
// «Parques nacionales de España» de Wikipedia (CC BY-SA); el punto, de Wikidata por el título de cada artículo.
try {
  const r = await fetch('https://es.wikipedia.org/w/index.php?action=raw&title=' + encodeURIComponent('Parques nacionales de España'), { headers: UA, signal: AbortSignal.timeout(60000) })
  const t = await r.text()
  const tab = t.slice(t.indexOf('{|'), t.indexOf('\n|}', t.indexOf('{|')))
  const filas = tab.split(/\n\|-[^\n]*/).slice(1)
  const ps = []
  for (const f of filas) {
    const l = f.match(/\[\[(Parque [Nn]acional[^|\]]*)(?:\|([^\]]+))?\]\]/); if (!l) continue
    const plano = f.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{\s*(?:esd|nts)\s*\}\}/gi, '')
    const años = [...plano.matchAll(/\b(19[0-9]{2}|20[0-2][0-9])\b/g)].map(m => +m[1])
    const ha = [...plano.matchAll(/(\d[\d .,]{2,})\s*(?:&nbsp;)?\s*ha\b/g)].map(m => +m[1].replace(/[ .]/g, '').replace(',', '.'))
    ps.push({ titulo: l[1].trim(), n: (l[2] ?? l[1]).replace(/^Parque [Nn]acional (de (la |los |las )?|del )?/, '').trim(), año: años.length ? Math.min(...años) : null, ha: ha.length ? Math.max(...ha) : 0 })
  }
  log.parquesWiki = ps.map(p => `${p.n} ${p.año} ${p.ha}`)
  const vals = ps.map(p => `"${p.titulo.replace(/"/g, '')}"@es`).join(' ')
  const b = await sparql(`SELECT ?t ?c ?a ?u WHERE { VALUES ?t { ${vals} } ?art schema:name ?t; schema:isPartOf <https://es.wikipedia.org/>; schema:about ?i.
    OPTIONAL { ?i wdt:P625 ?c } OPTIONAL { ?i p:P2046/psv:P2046 [wikibase:quantityAmount ?a; wikibase:quantityUnit ?u] } }`)
  for (const p of ps) {
    const x = b.filter(y => y.t.value === p.titulo)
    p.xy = coord(x.find(y => y.c)?.c.value)
    if (!p.ha) for (const y of x) { const u = y.u?.value.split('/').pop(); if (y.a && HA[u]) p.ha = Math.max(p.ha, +y.a.value * HA[u]) }
    p.id = p.titulo
  }
  datos.parques = ps.filter(p => p.xy).map(({ titulo, ...p }) => p).sort((a, b) => (a.año ?? 9999) - (b.año ?? 9999))
  log.parques = datos.parques.map(p => `${p.n} ${p.año} ${Math.round(p.ha)} ${p.xy}`)
} catch (e) { log.avisos.push('parques: ' + e.message) }
await espera(1500)

// 2) Reservas de la biosfera
try {
  const b = await sparql(`SELECT ?i ?iLabel ?ini ?c WHERE { ?i wdt:P31 wd:Q158454; wdt:P17 wd:Q29. FILTER NOT EXISTS { ?i wdt:P576 [] }
    OPTIONAL { ?i wdt:P571 ?ini } OPTIONAL { ?i wdt:P625 ?c } SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }`)
  const m = new Map()
  for (const x of b) {
    const id = x.i.value.split('/').pop(); const n = x.iLabel.value
    if (/^Q\d+$/.test(n)) continue
    const p = m.get(id) ?? { id, n: n.replace(/^Reserva de (la )?[Bb]iosfera (de (la |los |las |el )?|del )?/, ''), año: null, xy: null }
    const a = año(x.ini?.value); if (a && (!p.año || a < p.año)) p.año = a
    p.xy ??= coord(x.c?.value); m.set(id, p)
  }
  datos.biosfera = [...m.values()].filter(p => p.xy)
  log.biosfera = datos.biosfera.length
} catch (e) { log.avisos.push('biosfera: ' + e.message) }

// 3) Superficie protegida por país (último año), terrestre y marina
try {
  const { filas, etiquetas } = await est('protegida', 'env_bio4', 'unit=PC')
  const ult = (ap) => [...new Set(filas.filter(f => f.areaprot === ap).map(f => f.time))].sort().at(-1)
  const pais = (g) => /^[A-Z]{2}$/.test(g) || g === 'EU27_2020'
  const tabla = (ap) => { const t = ult(ap); return { año: t, paises: filas.filter(f => f.areaprot === ap && f.time === t && pais(f.geo)).map(f => ({ id: f.geo === 'EL' ? 'GR' : f.geo === 'UK' ? 'GB' : f.geo, n: etiquetas.geo[f.geo], v: f.v })).sort((a, b) => b.v - a.v) } }
  datos.protegida = { tierra: tabla('TPA'), mar: tabla('MPA'), serieES: [...new Set(filas.map(f => f.time))].sort().map(t => [t, filas.find(f => f.geo === 'ES' && f.time === t && f.areaprot === 'TPA')?.v ?? null, filas.find(f => f.geo === 'ES' && f.time === t && f.areaprot === 'MPA')?.v ?? null]) }
} catch (e) { log.avisos.push('protegida: ' + e.message) }

// 4) Bosque y otras tierras arboladas (miles de ha)
try {
  const { filas } = await est('bosque', 'for_area', 'geo=ES&unit=THS_HA')
  const ts = [...new Set(filas.map(f => f.time))].sort()
  datos.bosque = { años: ts, bosque: ts.map(t => filas.find(f => f.time === t && f.indic_fo === 'FOR')?.v ?? null), otra: ts.map(t => filas.find(f => f.time === t && f.indic_fo === 'OWL')?.v ?? null) }
} catch (e) { log.avisos.push('bosque: ' + e.message) }

// 5) Cubierta del suelo por región (LUCAS): porcentaje de cada gran clase
try {
  const CL = { A00: 'Artificial', B00: 'Cultivos', C00: 'Bosque', D00: 'Matorral', E00: 'Pastos', F00: 'Suelo desnudo', G00: 'Agua', H00: 'Humedales' }
  const { filas, etiquetas } = await est('suelo', 'lan_lcv_ovw', 'unit=PC&' + Object.keys(CL).map(c => 'landcover=' + c).join('&'))
  const es = filas.filter(f => /^ES\d{0,2}$/.test(f.geo) && f.geo.length !== 3)
  const t = [...new Set(es.map(f => f.time))].sort().at(-1)
  const regiones = [...new Set(es.filter(f => f.time === t).map(f => f.geo))]
  datos.suelo = { año: t, clases: Object.entries(CL).map(([id, n]) => ({ id, n })), regiones: regiones.map(g => ({ id: g, n: (etiquetas.geo[g] ?? g).replace(/^ES$|^Spain$/, 'España'), v: Object.keys(CL).map(c => es.find(f => f.geo === g && f.time === t && f.landcover === c)?.v ?? 0) })) }
  log.suelo = { año: t, regiones: regiones.length }
} catch (e) { log.avisos.push('suelo: ' + e.message) }

// 6) Aves comunes del campo (índice 2000 = 100)
try {
  const { filas } = await est('aves', 'env_bio2', 'geo=ES')
  datos.aves = filas.map(f => [f.time, f.v]).sort()
} catch (e) { log.avisos.push('aves: ' + e.message) }

writeFileSync(here('../public/naturaleza/data/naturaleza.json'), JSON.stringify(datos))
try {
  const R = here('../src/resumen.json'), r = existsSync(R) ? JSON.parse(readFileSync(R, 'utf8')) : {}
  const es = datos.protegida?.tierra.paises.find(p => p.id === 'ES')
  r.naturaleza = { parques: datos.parques?.length ?? null, protegidaPct: es?.v ?? null, protegidaAño: datos.protegida?.tierra.año ?? null, bosque: datos.bosque ? datos.bosque.años.map((a, i) => [a, datos.bosque.bosque[i]]) : null, parquesAños: datos.parques?.map(p => p.año) ?? [] }
  writeFileSync(R, JSON.stringify(r, null, 1) + '\n'); log.resumen = r.naturaleza
} catch (e) { log.avisos.push('resumen: ' + e.message) }
writeFileSync(here('../fuentes/naturaleza-log.json'), JSON.stringify(log, null, 1))
console.log('ok', log.avisos)
