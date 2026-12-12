// Clima: el calor y la lluvia de los observatorios españoles con series largas, año a año.
// Fuente: GHCN-Daily de la NOAA (dominio público), que recoge los datos diarios de los observatorios de AEMET.
// Se eligen las estaciones de España con temperatura máxima y mínima desde 1965 o antes y hasta hace un año.
// Por estación y año: temperatura media, media de las máximas, días de 35 °C o más, noches tropicales (mínima de 20 °C o más)
// y lluvia total; solo años con al menos 330 días medidos (lluvia: 330 días con dato).
// Escribe public/clima/data/clima.json, resumen.clima y fuentes/clima-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/clima/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [], estaciones: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function texto(u, t = 300) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text() }
    catch (e) { if (i === 2) throw e; await espera(5000 * (i + 1)) }
  }
}
const NOAA = 'https://www.ncei.noaa.gov/pub/data/ghcn/daily/'
const HOY = new Date().getUTCFullYear()

// 1) Estaciones de España con series largas de máximas y mínimas
const inv = await texto(NOAA + 'ghcnd-inventory.txt')
const rango = {}
for (const l of inv.split('\n')) {
  if (!l.startsWith('SP')) continue
  const id = l.slice(0, 11), el = l.slice(31, 35), a = +l.slice(36, 40), b = +l.slice(41, 45)
  ;(rango[id] ??= {})[el] = [a, b]
}
const ids = Object.entries(rango).filter(([, r]) => r.TMAX && r.TMIN && r.TMAX[0] <= 1965 && r.TMIN[0] <= 1965 && r.TMAX[1] >= HOY - 1).map(([id]) => id)
const est = await texto(NOAA + 'ghcnd-stations.txt')
const ficha = {}
for (const l of est.split('\n')) { const id = l.slice(0, 11); if (ids.includes(id)) ficha[id] = { lat: +l.slice(12, 20), lon: +l.slice(21, 30), alt: +l.slice(31, 37), n: l.slice(41, 71).trim() } }
log.candidatas = ids.length

// 2) Cada estación: datos diarios → resumen por año
function csv(t) {
  const filas = t.split('\n').filter(Boolean)
  const parte = (l) => { const out = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(c); c = '' } else c += ch } out.push(c); return out }
  const cab = parte(filas[0])
  return { cab, filas: filas.slice(1).map(parte) }
}
const NOMBRE = (n) => n.toLowerCase().replace(/\b\w/g, m => m.toUpperCase()).replace(/ Aeropuerto| Airport| Aero\b/i, ' (aeropuerto)').replace(/\s+/g, ' ').trim()
const estaciones = []
// Diario de las grandes ciudades (para «El día que naciste»): máxima, mínima y lluvia de cada día en décimas, desde el primer día
const DIARIO = /Madrid - Retiro|Barcelona|^Valencia|Sevilla|Malaga|Zaragoza|Bilbao|A Coruna|Murcia|Alicante|Valladolid|Sta\. Cruz De Tenerife|Pamplona|San Sebastian|Badajoz|Cordoba|Salamanca|Burgos|Leon|Santander|Cadiz|Huelva|Albacete/i
mkdirSync(here('../public/clima/data/diario'), { recursive: true })
const diario = []
for (const id of ids) {
  try {
    const { cab, filas } = csv(await texto(`https://www.ncei.noaa.gov/data/global-historical-climatology-network-daily/access/${id}.csv`))
    const i = (k) => cab.indexOf(k), iD = i('DATE'), iX = i('TMAX'), iN = i('TMIN'), iP = i('PRCP'), aX = i('TMAX_ATTRIBUTES'), aN = i('TMIN_ATTRIBUTES'), aP = i('PRCP_ATTRIBUTES')
    const malo = (f, a) => a >= 0 && (f[a] ?? '').split(',')[1]?.trim() // marca de calidad: el dato no pasó un control
    const año = {}
    for (const f of filas) {
      const y = f[iD].slice(0, 4), o = (año[y] ??= { sx: 0, nx: 0, sn: 0, nn: 0, c35: 0, n20: 0, p: 0, np: 0 })
      const x = f[iX] === '' || malo(f, aX) ? null : +f[iX], m = f[iN] === '' || malo(f, aN) ? null : +f[iN], p = iP < 0 || f[iP] === '' || malo(f, aP) ? null : +f[iP]
      if (x != null && m != null && !isNaN(x) && !isNaN(m)) { o.sx += x; o.nx++; o.sn += m; o.nn++; if (x >= 35) o.c35++; if (m >= 20) o.n20++ }
      if (p != null && !isNaN(p)) { o.p += p; o.np++ }
    }
    // las cifras del fichero de acceso de la NOAA ya vienen en °C y mm; por si vinieran en décimas, se comprueba la escala
    const ys = Object.keys(año).filter(y => año[y].nx >= 330).sort()
    if (ys.length < 40) { log.avisos.push(id + ': pocos años completos (' + ys.length + ')'); continue }
    const escala = Math.abs(año[ys[0]].sx / año[ys[0]].nx) > 60 ? 10 : 1
    if (escala === 10) for (const y of Object.keys(año)) { const o = año[y]; o.sx /= 10; o.sn /= 10; o.p /= 10 }
    // con escala en décimas, recalcular días de calor y noches tropicales
    if (escala === 10) { for (const y of Object.keys(año)) { año[y].c35 = 0; año[y].n20 = 0 } for (const f of filas) { const y = f[iD].slice(0, 4), x = +f[iX] / 10, m = +f[iN] / 10; if (f[iX] !== '' && f[iN] !== '' && !malo(f, aX) && !malo(f, aN)) { if (x >= 35) año[y].c35++; if (m >= 20) año[y].n20++ } } }
    const a0 = +ys[0], a1 = +ys.at(-1), r1 = (v) => Math.round(v * 10) / 10
    const serie = (fn) => Array.from({ length: a1 - a0 + 1 }, (_, k) => { const o = año[a0 + k]; return o && o.nx >= 330 ? fn(o) : null })
    estaciones.push({ id, ...ficha[id], n: NOMBRE(ficha[id]?.n ?? id), desde: a0,
      t: serie(o => r1((o.sx / o.nx + o.sn / o.nn) / 2)), x: serie(o => r1(o.sx / o.nx)),
      c35: serie(o => Math.round(o.c35 * 365 / o.nx)), n20: serie(o => Math.round(o.n20 * 365 / o.nn)),
      p: Array.from({ length: a1 - a0 + 1 }, (_, k) => { const o = año[a0 + k]; return o && o.np >= 330 ? Math.round(o.p * 365 / o.np) : null }) })
    log.estaciones.push([id, ficha[id]?.n, a0, a1, ys.length, escala])
    if (DIARIO.test(ficha[id]?.n ?? '')) {
      const dia = new Map()
      for (const f of filas) {
        const x = f[iX] === '' || malo(f, aX) ? null : Math.round((+f[iX] / escala) * 10), m = f[iN] === '' || malo(f, aN) ? null : Math.round((+f[iN] / escala) * 10), p = iP < 0 || f[iP] === '' || malo(f, aP) ? null : Math.round((+f[iP] / escala) * 10)
        dia.set(f[iD].slice(0, 10), [x, m, p])
      }
      const fs = [...dia.keys()].sort(), d0 = Date.parse(fs[0] + 'T00:00Z'), n = Math.round((Date.parse(fs.at(-1) + 'T00:00Z') - d0) / 864e5) + 1
      const col = (k) => Array.from({ length: n }, (_, j) => { const v = dia.get(new Date(d0 + j * 864e5).toISOString().slice(0, 10)); return v?.[k] ?? null })
      writeFileSync(here(`../public/clima/data/diario/${id}.json`), JSON.stringify({ id, n: NOMBRE(ficha[id].n), desde: fs[0], x: col(0), m: col(1), p: col(2) }))
      diario.push({ id, n: NOMBRE(ficha[id].n), desde: fs[0], hasta: fs.at(-1) })
    }
  } catch (e) { log.avisos.push(id + ': ' + e.message) }
  await espera(400)
}

// 3) Calentamiento: diferencia de cada año con la media de 1961-1990 de su estación, y la media de todas
const ref = (e) => { const v = e.t.filter((_, k) => e.desde + k >= 1961 && e.desde + k <= 1990 && e.t[k] != null); return v.length >= 20 ? v.reduce((a, b) => a + b, 0) / v.length : null }
const a0 = Math.min(...estaciones.map(e => e.desde)), a1 = Math.max(...estaciones.map(e => e.desde + e.t.length - 1))
const años = Array.from({ length: a1 - a0 + 1 }, (_, k) => a0 + k)
for (const e of estaciones) e.ref = ref(e) == null ? null : Math.round(ref(e) * 100) / 100
const anomalia = años.map(a => { const vs = estaciones.filter(e => e.ref != null && e.t[a - e.desde] != null).map(e => e.t[a - e.desde] - e.ref); return vs.length >= Math.max(5, estaciones.length * 0.6) ? Math.round(vs.reduce((x, y) => x + y, 0) / vs.length * 100) / 100 : null })
const media = (k) => años.map(a => { const vs = estaciones.map(e => e[k][a - e.desde]).filter(v => v != null); return vs.length >= Math.max(5, estaciones.length * 0.6) ? Math.round(vs.reduce((x, y) => x + y, 0) / vs.length * 10) / 10 : null })
const datos = { fecha: new Date().toISOString().slice(0, 10), años, anomalia, c35: media('c35'), n20: media('n20'), p: media('p'), estaciones, diario }
writeFileSync(here('../public/clima/data/clima.json'), JSON.stringify(datos))
const ult = (s) => { for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const [i, an] = ult(anomalia)
  r.clima = { anomalia: an, año: i != null ? años[i] : null, estaciones: estaciones.length, rayas: anomalia.slice(-60) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/clima-log.json'), JSON.stringify(log, null, 1))
console.log('clima', estaciones.length, 'estaciones', log.avisos.slice(0, 5))
