// Sonda para el visor en directo: trenes (Renfe), incidencias de tráfico (DGT, Cataluña, Euskadi) y aviones (ADS-B).
// Apunta estado, CORS, tamaño, tipos y una muestra. Solo con [sonda]. Escribe fuentes/sonda-visor.json y una muestra
// del XML de la DGT en fuentes/sonda-visor-dgt.xml.
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)', Origin: 'https://sermase.github.io' }
const URLS = {
  renfeLD: 'https://tiempo-real.largorecorrido.renfe.com/renfe-visor/flotaLD.json',
  renfeVisor: 'https://tiempo-real.largorecorrido.renfe.com/renfe-visor/',
  renfeEstaciones: 'https://tiempo-real.largorecorrido.renfe.com/renfe-visor/estaciones.json',
  cercanias: 'https://gtfsrt.renfe.com/vehicle_positions.json',
  alertas: 'https://gtfsrt.renfe.com/alerts.json',
  dgt36: 'https://nap.dgt.es/datex2/v3/dgt/SituationPublication/datex2_v36.xml',
  dgtInfocar: 'https://infocar.dgt.es/datex2/dgt/SituationPublication/all/content.xml',
  sct: 'https://infocar.dgt.es/datex2/sct/SituationPublication/all/content.xml',
  euskadi: 'https://api.euskadi.eus/traffic/v1.0/incidences?_page=1',
  adsblol: 'https://api.adsb.lol/v2/point/40.4/-3.7/250',
  airplanesLive: 'https://api.airplanes.live/v2/point/40.4/-3.7/250',
  opensky: 'https://opensky-network.org/api/states/all?lamin=35&lomin=-10&lamax=44&lomax=5',
}
const out = { fecha: new Date().toISOString(), fuentes: {} }
for (const [k, u] of Object.entries(URLS)) {
  const t0 = Date.now()
  try {
    const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(60000) })
    const buf = Buffer.from(await r.arrayBuffer()), txt = buf.toString('utf8')
    const o = out.fuentes[k] = { url: u, estado: r.status, ms: Date.now() - t0, bytes: buf.length, tipo: r.headers.get('content-type'), cors: r.headers.get('access-control-allow-origin'), cache: r.headers.get('cache-control') }
    if (/xml/.test(o.tipo ?? '') || txt.startsWith('<?xml')) {
      o.registros = (txt.match(/<(?:\w+:)?situationRecord\b/g) ?? []).length
      o.tipos = Object.fromEntries(Object.entries([...txt.matchAll(/situationRecord[^>]*xsi:type="([^"]+)"/g)].reduce((a, m) => (a[m[1]] = (a[m[1]] ?? 0) + 1, a), {})))
      o.etiquetas = [...new Set([...txt.slice(0, 200000).matchAll(/<((?:\w+:)?\w+)[\s>]/g)].map(m => m[1]))].slice(0, 150)
      if (k === 'dgt36' || (k === 'dgtInfocar' && !out.fuentes.dgt36?.registros)) writeFileSync(here(`../fuentes/sonda-visor-${k}.xml`), txt.slice(0, 60000))
      o.muestra = txt.slice(0, 800)
    } else if (/json/.test(o.tipo ?? '') || /^[[{]/.test(txt.trim())) {
      o.muestra = txt.slice(0, 2500)
    } else o.muestra = txt.slice(0, 3000)
  } catch (e) { out.fuentes[k] = { url: u, error: String(e.message ?? e), ms: Date.now() - t0 } }
}
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/sonda-visor.json'), JSON.stringify(out, null, 1))
console.log('sonda visor', Object.fromEntries(Object.entries(out.fuentes).map(([k, v]) => [k, [v.estado ?? v.error, v.bytes, v.cors]])))
