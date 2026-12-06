// Trenes: los trenes de alta velocidad y larga distancia de Renfe que circulan hoy, según su horario (GTFS de Renfe,
// datos abiertos en data.renfe.com, licencia CC BY 4.0), y los viajeros de tren en España y Europa (Eurostat rail_pa_total).
// Se calcula cada día: para cada tren del día, sus paradas con hora de llegada y salida. La página mueve los trenes
// por el mapa interpolando entre paradas según la hora. No son posiciones reales: es el horario.
// Escribe public/trenes/data/trenes.json, resumen.trenes y fuentes/trenes-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/trenes/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function get(u, t = 180, tipo = 'json') {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return tipo === 'json' ? await r.json() : tipo === 'buf' ? Buffer.from(await r.arrayBuffer()) : await r.text() }
    catch (e) { if (i === 2) throw e; await espera(5000 * (i + 1)) }
  }
}
const datos = { fecha: new Date().toISOString().slice(0, 10) }

// 1) GTFS de alta velocidad y larga distancia
try {
  let url = null
  try {
    const r = await get('https://data.renfe.com/api/3/action/package_search?q=gtfs&rows=20', 60)
    const res = r.result.results.flatMap(p => (p.resources ?? []).map(x => ({ p: p.name, n: x.name, u: x.url })))
    log.recursos = res
    url = res.find(x => /AV_LD|alta velocidad|larga distancia/i.test(x.u + ' ' + x.n + ' ' + x.p) && /\.zip/i.test(x.u))?.u ?? null
  } catch (e) { log.avisos.push('ckan: ' + e.message) }
  url ??= 'https://ssl.renfe.com/gtransit/Fichero_AV_LD/google_transit.zip'
  log.gtfs = url
  const dir = '/tmp/gtfs-avld'
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  writeFileSync(dir + '/g.zip', await get(url, 300, 'buf'))
  execSync(`unzip -o -q ${dir}/g.zip -d ${dir}`)
  const csv = (f) => { const t = readFileSync(`${dir}/${f}`, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter(Boolean); const parte = (l) => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = '' } else c += ch } o.push(c); return o.map(x => x.trim()) }; const cab = parte(t[0]); return t.slice(1).map(l => { const v = parte(l); return Object.fromEntries(cab.map((k, i) => [k, v[i]])) }) }
  // el día de hoy en Madrid
  const hoy = new Date(Date.now() + 3600e3 * (new Date().getTimezoneOffset() === 0 ? 1 : 0)).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' }).replace(/-/g, '')
  const dsem = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(hoy.slice(0, 4) + '-' + hoy.slice(4, 6) + '-' + hoy.slice(6) + 'T12:00:00Z').getUTCDay()]
  const activos = new Set()
  if (existsSync(dir + '/calendar.txt')) for (const c of csv('calendar.txt')) if (c[dsem] === '1' && c.start_date <= hoy && c.end_date >= hoy) activos.add(c.service_id)
  if (existsSync(dir + '/calendar_dates.txt')) for (const c of csv('calendar_dates.txt')) if (c.date === hoy) { if (c.exception_type === '1') activos.add(c.service_id); else activos.delete(c.service_id) }
  const rutas = Object.fromEntries(csv('routes.txt').map(r => [r.route_id, r.route_short_name || r.route_long_name || '']))
  const viajes = csv('trips.txt').filter(t => activos.has(t.service_id))
  const idx = new Map(), paradas = []
  const st = csv('stops.txt'); const stop = Object.fromEntries(st.map(s => [s.stop_id, s]))
  const seg = (h) => { const [a, b, c] = h.split(':').map(Number); return a * 3600 + b * 60 + (c || 0) }
  const porViaje = new Map()
  for (const s of csv('stop_times.txt')) { const a = porViaje.get(s.trip_id) ?? []; a.push(s); porViaje.set(s.trip_id, a) }
  const trenes = []
  for (const v of viajes) {
    const ss = (porViaje.get(v.trip_id) ?? []).sort((a, b) => +a.stop_sequence - +b.stop_sequence)
    if (ss.length < 2) continue
    const p = []
    for (const s of ss) {
      const o = stop[s.stop_id]; if (!o) continue
      if (!idx.has(s.stop_id)) { idx.set(s.stop_id, paradas.length); paradas.push([o.stop_name, +(+o.stop_lon).toFixed(4), +(+o.stop_lat).toFixed(4)]) }
      p.push([idx.get(s.stop_id), seg(s.arrival_time), seg(s.departure_time)])
    }
    trenes.push({ t: rutas[v.route_id] ?? '', n: v.trip_short_name || v.trip_id.slice(0, 8), p })
  }
  // el mismo tren sale a veces repetido (varios servicios para el mismo día): uno por número, hora de salida y destino
  const vistos = new Set(), unicos = trenes.filter(t => { const k = t.n + '|' + t.p[0][2] + '|' + t.p.at(-1)[0]; if (vistos.has(k)) return false; vistos.add(k); return true })
  trenes.length = 0; trenes.push(...unicos)
  datos.gtfs = { dia: hoy, paradas, trenes }
  // Para el visor en directo: nombre y sitio de cada estación por su código, y tipo de tren por su número
  try {
    mkdirSync(here('../public/visor/data'), { recursive: true })
    writeFileSync(here('../public/visor/data/estaciones.json'), JSON.stringify({ dia: hoy,
      est: Object.fromEntries(st.filter(s => s.stop_lat).map(s => [s.stop_id, [s.stop_name, +(+s.stop_lon).toFixed(4), +(+s.stop_lat).toFixed(4)]])),
      tipo: Object.fromEntries(trenes.map(t => [t.n, t.t])) }))
  } catch (e) { log.avisos.push('estaciones del visor: ' + e.message) }
  log.trenesHoy = trenes.length
  log.tipos = [...new Set(trenes.map(t => t.t))].slice(0, 30)
} catch (e) { log.avisos.push('gtfs: ' + e.message) }

// 2) Viajeros de tren por país (millones de viajeros-km) y población, para viajes por habitante
try {
  const EST = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
  const leer = (d) => { const ids = d.id, cats = ids.map(k => Object.keys(d.dimension[k].category.index)), size = d.size; const f = []; for (const [k, v] of Object.entries(d.value ?? {})) { let i = +k; const o = { v }; for (let j = ids.length - 1; j >= 0; j--) { o[ids[j]] = cats[j][i % size[j]]; i = Math.floor(i / size[j]) } f.push(o) } return f }
  const pk = leer(await get(`${EST}rail_pa_total?lang=en&unit=MIO_PKM`))
  const pas = leer(await get(`${EST}rail_pa_total?lang=en&unit=THS_PAS`))
  const pob = leer(await get(`${EST}tps00001?lang=en`))
  const PAIS = { EU27_2020: 'UE', BE: 'Bélgica', BG: 'Bulgaria', CZ: 'Chequia', DK: 'Dinamarca', DE: 'Alemania', EE: 'Estonia', IE: 'Irlanda', EL: 'Grecia', ES: 'España', FR: 'Francia', HR: 'Croacia', IT: 'Italia', LV: 'Letonia', LT: 'Lituania', LU: 'Luxemburgo', HU: 'Hungría', NL: 'Países Bajos', AT: 'Austria', PL: 'Polonia', PT: 'Portugal', RO: 'Rumanía', SI: 'Eslovenia', SK: 'Eslovaquia', FI: 'Finlandia', SE: 'Suecia', NO: 'Noruega', CH: 'Suiza' }
  const años = [...new Set(pk.map(f => f.time))].filter(a => +a >= 2005).sort()
  const P = (g, a) => pob.find(f => f.geo === g && f.time === a)?.v ?? pob.filter(f => f.geo === g).sort((x, y) => +y.time - +x.time)[0]?.v
  datos.km = { años, nombres: PAIS, series: Object.fromEntries(Object.keys(PAIS).map(g => [g, años.map(a => { const v = pk.find(f => f.geo === g && f.time === a)?.v, p = P(g, a); return v != null && p ? Math.round(v * 1e6 / p) : null })]).filter(([, s]) => s.some(v => v != null))) }
  const añosP = [...new Set(pas.map(f => f.time))].filter(a => +a >= 2005).sort()
  datos.viajeros = { años: añosP, es: añosP.map(a => { const v = pas.find(f => f.geo === 'ES' && f.time === a)?.v; return v == null ? null : Math.round(v / 1000) }) }
} catch (e) { log.avisos.push('eurostat: ' + e.message) }

writeFileSync(here('../public/trenes/data/trenes.json'), JSON.stringify(datos))
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const v = datos.viajeros?.es ?? [], k = v.findLastIndex?.(x => x != null) ?? -1
  r.trenes = { hoy: datos.gtfs?.trenes.length ?? null, viajeros: k >= 0 ? v[k] : null, año: k >= 0 ? datos.viajeros.años[k] : null, serie: v.slice(-15) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/trenes-log.json'), JSON.stringify(log, null, 1))
console.log('trenes', log.trenesHoy, log.avisos)
