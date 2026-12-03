// Naturaleza: espacios protegidos, bosques y de qué está cubierto el suelo.
// Wikipedia (CC BY-SA): lista de parques nacionales con año, superficie y coordenadas.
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
// «Parques nacionales de España» de Wikipedia (CC BY-SA); el punto, de la API de Wikipedia (coordenadas de cada artículo).
try {
  const r = await fetch('https://es.wikipedia.org/w/index.php?action=raw&title=' + encodeURIComponent('Parques nacionales de España'), { headers: UA, signal: AbortSignal.timeout(60000) })
  const t = await r.text()
  const tab = t.slice(t.indexOf('{|'), t.indexOf('\n|}', t.indexOf('{|')))
  const filas = tab.split(/\n\|-[^\n]*/).slice(1)
  const ps = []
  const celdas = (f) => { const out = []; for (const ln of f.split('\n')) { if (/^\|[-}+]/.test(ln)) continue; if (/^[|!]/.test(ln)) out.push(...ln.slice(1).split('||')); else if (out.length) out[out.length - 1] += '\n' + ln } return out }
  for (const f of filas) {
    const c = celdas(f); if (c.length < 5) continue
    const l = c[0].match(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/); if (!l || !/[Pp]arque/.test(l[1])) continue
    const año = c[2].match(/\b(19\d\d|20\d\d)\b/)
    const sup = c[4].replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/&nbsp;|\s/g, '').split('/').filter(x => !/\((Pp|ZPP)\)/i.test(x)).map(x => parseFloat(x.replace(/\(.*$/, '').replace(/[^\d,]/g, '').replace(',', '.'))).filter(x => x > 0)
    ps.push({ titulo: l[1].trim(), n: (l[2] ?? l[1]).replace(/^Parque [Nn]acional (de (la |los |las )?|del )?/, '').trim(), año: año ? +año[1] : null, ha: sup.length ? sup[sup.length - 1] : 0 })
  }
  log.parquesWiki = ps.map(p => `${p.n} ${p.año} ${p.ha}`)
  // Coordenadas de cada artículo (siguiendo redirecciones) con la API de Wikipedia
  const api = await get('https://es.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=coordinates&titles=' + encodeURIComponent(ps.map(p => p.titulo).join('|')))
  const red = Object.fromEntries([...(api.query.normalized ?? []), ...(api.query.redirects ?? [])].map(x => [x.from, x.to]))
  const pos = Object.fromEntries(Object.values(api.query.pages).filter(p => p.coordinates).map(p => [p.title, [p.coordinates[0].lon, p.coordinates[0].lat]]))
  for (const p of ps) { let t = p.titulo; for (let k = 0; k < 3 && red[t]; k++) t = red[t]; p.xy = pos[t] ?? null; p.id = t }
  // Sin coordenadas en el artículo: las de Wikidata del mismo artículo
  const faltan = ps.filter(p => !p.xy)
  if (faltan.length) {
    const b = await sparql(`SELECT ?t ?c WHERE { VALUES ?t { ${faltan.map(p => `"${p.id.replace(/"/g, '')}"@es`).join(' ')} } ?art schema:name ?t; schema:isPartOf <https://es.wikipedia.org/>; schema:about ?i. ?i wdt:P625 ?c }`)
    for (const p of faltan) p.xy = coord(b.find(y => y.t.value === p.id)?.c.value) ?? null
    log.sinCoordenadas = faltan.map(p => `${p.id}: ${p.xy ? 'Wikidata' : 'nada'}`)
  }
  datos.parques = ps.filter(p => p.xy).map(({ titulo: _t, ...p }) => p).sort((a, b) => (a.año ?? 9999) - (b.año ?? 9999))
  log.parques = datos.parques.map(p => `${p.n} ${p.año} ${Math.round(p.ha)} ${p.xy}`)
} catch (e) { log.avisos.push('parques: ' + e.message) }
await espera(1500)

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
