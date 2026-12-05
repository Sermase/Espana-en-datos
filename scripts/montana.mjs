// Montaña y nieve: las cumbres de España (Wikidata, CC0: montañas de 2.000 m o más con altitud, sierra y coordenadas),
// las estaciones de esquí (Wikidata) con la nieve de hoy y la que se espera en una semana (Open-Meteo, CC BY 4.0),
// y los días con nieve en el suelo de cada invierno en los observatorios de montaña (NOAA GHCN-Daily, dominio público).
// Escribe public/montana/data/montana.json, resumen.montana y fuentes/montana-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/montana/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function get(u, t = 180, json = true) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: { ...UA, accept: json ? 'application/json, application/sparql-results+json' : '*/*' }, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return json ? await r.json() : await r.text() }
    catch (e) { if (i === 2) throw e; await espera(5000 * (i + 1)) }
  }
}
const sparql = async (q) => (await get('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), 150)).results.bindings
const coord = (s) => { const m = s?.match(/Point\(([-\d.]+) ([-\d.]+)\)/); return m ? [+(+m[1]).toFixed(4), +(+m[2]).toFixed(4)] : null }
const datos = { fecha: new Date().toISOString().slice(0, 10) }

// 1) Cumbres de 2.000 m o más
try {
  const b = await sparql(`SELECT ?m ?mLabel ?alt ?c ?sierraLabel WHERE { ?m wdt:P31/wdt:P279* wd:Q8502; wdt:P17 wd:Q29; wdt:P2044 ?alt; wdt:P625 ?c. FILTER(?alt >= 2000 && ?alt < 3800) OPTIONAL { ?m wdt:P4552 ?sierra } SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". } }`)
  const m = new Map()
  for (const x of b) {
    const id = x.m.value.split('/').pop(), n = x.mLabel.value; if (/^Q\d+$/.test(n)) continue
    const xy = coord(x.c.value); if (!xy || xy[1] < 27 || xy[1] > 44) continue
    const p = m.get(id); const alt = Math.round(+x.alt.value)
    if (!p) m.set(id, { id, n, alt, lon: xy[0], lat: xy[1], sierra: x.sierraLabel?.value && !/^Q\d+$/.test(x.sierraLabel.value) ? x.sierraLabel.value : null })
    else if (!p.sierra && x.sierraLabel?.value && !/^Q\d+$/.test(x.sierraLabel.value)) p.sierra = x.sierraLabel.value
  }
  // dos cumbres con el mismo nombre a menos de 1 km: la misma montaña repetida
  const lista = [...m.values()].sort((a, b) => b.alt - a.alt)
  datos.cumbres = lista.filter((p, i) => !lista.slice(0, i).some(q => q.n === p.n && Math.hypot(q.lon - p.lon, q.lat - p.lat) < 0.01))
  log.cumbres = datos.cumbres.length
} catch (e) { log.avisos.push('cumbres: ' + e.message) }
await espera(2000)

// 2) Estaciones de esquí y su nieve
try {
  const b = await sparql(`SELECT ?e ?eLabel ?c ?alt WHERE { ?e wdt:P31/wdt:P279* wd:Q130003; wdt:P17 wd:Q29; wdt:P625 ?c. OPTIONAL { ?e wdt:P2044 ?alt } SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". } }`)
  const m = new Map()
  for (const x of b) { const id = x.e.value.split('/').pop(), n = x.eLabel.value; if (/^Q\d+$/.test(n) || m.has(id)) continue; const xy = coord(x.c.value); if (!xy) continue; m.set(id, { id, n, lon: xy[0], lat: xy[1], alt: x.alt ? Math.round(+x.alt.value) : null }) }
  // fuera: Andorra (sale en Wikidata con la frontera mal puesta) y las pistas cubiertas
  const est = [...m.values()].filter(e => e.lat > 35 && !(e.lat > 42.42 && e.lat < 42.66 && e.lon > 1.4 && e.lon < 1.79) && !/snowzone|xanadu/i.test(e.n))
  for (const e of est) e.n = e.n.replace(/^(Estación de esquí( nórdico)? de |Centro de esquí( nórdico)? (en |de )?|centro de esquí en )/i, '').replace(/\s*\((estación de esqu[ií][^)]*)\)/i, '').trim()
  // nieve en el suelo ahora y nieve prevista para los próximos siete días (modelo de Open-Meteo, a la altitud de la estación)
  for (let i = 0; i < est.length; i += 20) {
    const l = est.slice(i, i + 20)
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${l.map(e => e.lat).join(',')}&longitude=${l.map(e => e.lon).join(',')}${l.every(e => e.alt) ? '&elevation=' + l.map(e => e.alt).join(',') : ''}&current=snow_depth,temperature_2m&daily=snowfall_sum&forecast_days=7&timezone=Europe%2FMadrid`
    const r = await get(u, 60), arr = Array.isArray(r) ? r : [r]
    arr.forEach((x, k) => { const e = l[k]; e.nieve = x.current?.snow_depth != null ? Math.round(x.current.snow_depth * 100) : null; e.temp = x.current?.temperature_2m ?? null; e.semana = x.daily?.snowfall_sum ? Math.round(x.daily.snowfall_sum.reduce((a, b) => a + (b ?? 0), 0)) : null; e.dias = x.daily?.snowfall_sum ?? null; if (!e.alt && x.elevation) e.alt = Math.round(x.elevation) })
    await espera(1000)
  }
  datos.esqui = est
  datos.esquiFechas = Array.from({ length: 7 }, (_, k) => new Date(Date.now() + k * 864e5).toISOString().slice(0, 10))
  log.esqui = est.length
} catch (e) { log.avisos.push('esqui: ' + e.message) }

// 3) Días con nieve en el suelo por invierno en los observatorios de montaña con serie larga (NOAA GHCN-Daily)
try {
  const NOAA = 'https://www.ncei.noaa.gov/pub/data/ghcn/daily/'
  const HOY = new Date().getUTCFullYear()
  const inv = await get(NOAA + 'ghcnd-inventory.txt', 300, false)
  const ids = inv.split('\n').filter(l => l.startsWith('SP') && l.slice(31, 35) === 'SNWD' && +l.slice(36, 40) <= 1985 && +l.slice(41, 45) >= HOY - 1).map(l => l.slice(0, 11))
  const st = await get(NOAA + 'ghcnd-stations.txt', 300, false)
  const ficha = Object.fromEntries(st.split('\n').filter(l => ids.includes(l.slice(0, 11))).map(l => [l.slice(0, 11), { alt: +l.slice(31, 37), n: l.slice(41, 71).trim(), lat: +l.slice(12, 20), lon: +l.slice(21, 30) }]))
  const altas = ids.filter(id => ficha[id]?.alt >= 900).sort((a, b) => ficha[b].alt - ficha[a].alt).slice(0, 6)
  log.nieveCandidatas = ids.map(id => [id, ficha[id]?.n, ficha[id]?.alt])
  datos.inviernos = []
  for (const id of altas) {
    const t = await get(`https://www.ncei.noaa.gov/data/global-historical-climatology-network-daily/access/${id}.csv`, 300, false)
    const filas = t.split('\n').filter(Boolean)
    const cab = filas[0].split('","').map(x => x.replace(/"/g, ''))
    const iD = cab.indexOf('DATE'), iS = cab.indexOf('SNWD')
    if (iS < 0) continue
    const inv2 = {}
    for (const l of filas.slice(1)) {
      const f = l.match(/("([^"]*)"|[^,]*)(,|$)/g)?.map(x => x.replace(/,$/, '').replace(/^"|"$/g, '')) ?? []
      const d = f[iD], v = f[iS]; if (!d || v === '' || v == null) continue
      const [y, mo] = d.split('-').map(Number); if (mo >= 6 && mo <= 9) continue
      const temp = mo >= 10 ? y + 1 : y // el invierno se nombra por el año en que termina
      const o = (inv2[temp] ??= { n: 0, nieve: 0, max: 0 }); o.n++; if (+v > 0) o.nieve++; if (+v > o.max) o.max = +v
    }
    // muchos observatorios solo apuntan la nieve cuando la hay: un invierno cuenta si tiene algún registro
    const ys = Object.keys(inv2).map(Number).filter(y => inv2[y].n >= 1).sort((a, b) => a - b)
    if (ys.length < 25) continue
    // la escala de SNWD en estos ficheros es mm; se pasa a cm
    datos.inviernos.push({ id, n: ficha[id].n.toLowerCase().replace(/\b\w/g, m => m.toUpperCase()), alt: ficha[id].alt, desde: ys[0], dias: Array.from({ length: ys.at(-1) - ys[0] + 1 }, (_, k) => inv2[ys[0] + k] ? inv2[ys[0] + k].nieve : 0), max: Array.from({ length: ys.at(-1) - ys[0] + 1 }, (_, k) => inv2[ys[0] + k] ? Math.round(inv2[ys[0] + k].max / 10) : 0) })
    await espera(500)
  }
  log.inviernos = datos.inviernos.map(x => [x.n, x.alt, x.desde, x.dias.length])
} catch (e) { log.avisos.push('inviernos: ' + e.message) }

writeFileSync(here('../public/montana/data/montana.json'), JSON.stringify(datos))
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const conNieve = (datos.esqui ?? []).filter(e => (e.nieve ?? 0) > 0).length
  r.montana = { cumbres: datos.cumbres?.length ?? null, techo: datos.cumbres?.[0] ? [datos.cumbres[0].n, datos.cumbres[0].alt] : null, conNieve, estaciones: datos.esqui?.length ?? null, perfil: (datos.cumbres ?? []).slice(0, 40).map(c => c.alt) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/montana-log.json'), JSON.stringify(log, null, 1))
console.log('montana', log.cumbres, log.esqui, log.avisos)
