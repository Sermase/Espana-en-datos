// Visor en directo: junta en tres ficheros pequeños lo que pasa ahora mismo.
//  · trenes.json: trenes de larga distancia y media distancia de Renfe con su posición y retraso
//    (tiempo-real.largorecorrido.renfe.com, el mismo que usa el visor de Renfe), cercanías con posición
//    (GTFS Realtime de Renfe, CC BY 4.0) y los avisos de Renfe.
//  · carreteras.json: incidencias de tráfico de la DGT (Punto de Acceso Nacional, DATEX II 3.6, CC BY):
//    todo España salvo Cataluña y País Vasco, que tienen su propio servicio.
//  · aviones.json: aviones sobre España y alrededores por ADS-B (adsb.lol, ODbL).
// Se ejecuta cada ~10 minutos desde .github/workflows/directo.yml, que sube los ficheros a la rama `directo`
// (la página los lee de raw.githubusercontent.com), y una vez al día desde el flujo principal, que los guarda en
// public/visor/data como copia para cuando no hay red. Ningún dato personal: matrículas de avión y números de tren.
// Uso: node scripts/directo.mjs [carpeta]   (por defecto public/visor/data)
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const DIR = process.argv[2] ?? here('../public/visor/data')
mkdirSync(DIR, { recursive: true })
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const ahora = new Date().toISOString()
const estado = { fecha: ahora, fuentes: {} }
async function bajar(nombre, u, tipo = 'json') {
  const t0 = Date.now()
  try {
    const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(45000) })
    if (!r.ok) throw new Error('HTTP ' + r.status)
    const v = tipo === 'json' ? await r.json() : await r.text()
    estado.fuentes[nombre] = { ok: true, ms: Date.now() - t0 }
    return v
  } catch (e) { estado.fuentes[nombre] = { ok: false, error: String(e.message ?? e) }; return null }
}
const r5 = (x) => Math.round(x * 1e5) / 1e5

// 1) Trenes
{
  const ld = await bajar('renfeLD', 'https://tiempo-real.largorecorrido.renfe.com/renfe-visor/flotaLD.json')
  const ce = await bajar('cercanias', 'https://gtfsrt.renfe.com/vehicle_positions.json')
  const av = await bajar('avisosRenfe', 'https://gtfsrt.renfe.com/alerts.json')
  // [número, lat, lon, retraso en minutos, estación anterior, siguiente, llegada a la siguiente, origen, destino, producto]
  const largos = (ld?.trenes ?? []).filter(t => t.latitud && t.longitud).map(t => [t.codComercial, r5(t.latitud), r5(t.longitud), t.ultRetraso == null ? null : +t.ultRetraso, t.codEstAnt, t.codEstSig, t.horaLlegadaSigEst?.slice(11, 16) ?? null, t.codOrigen, t.codDestino, t.codProduct])
  // [línea, lat, lon, número de tren]
  const cerc = (ce?.entity ?? []).map(e => e.vehicle).filter(v => v?.position?.latitude).map(v => [(v.vehicle?.label ?? '').split('-')[0], r5(v.position.latitude), r5(v.position.longitude), v.vehicle?.id ?? ''])
  const avisos = (av?.entity ?? []).map(e => e.alert?.descriptionText?.translation?.find(x => x.language === 'es')?.text ?? e.alert?.descriptionText?.translation?.[0]?.text).filter(Boolean)
  const lineas = [...new Set((av?.entity ?? []).flatMap(e => (e.alert?.informedEntity ?? []).map(x => x.routeId).filter(Boolean)))].length
  writeFileSync(`${DIR}/trenes.json`, JSON.stringify({ fecha: ahora, renfe: ld?.fechaActualizacion ?? null, largos, cerc, avisos: avisos.slice(0, 120), lineasConAviso: lineas }))
}

// 2) Carreteras: cada situationRecord de la DGT, con su tipo, causa, carretera, kilómetros, sitio y tramo
{
  const x = await bajar('dgt', 'https://nap.dgt.es/datex2/v3/dgt/SituationPublication/datex2_v36.xml', 'text')
  const uno = (t, tag) => t.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1] ?? null
  const inc = []
  if (x) for (const m of x.matchAll(/<sit:situationRecord\b([^>]*)>([\s\S]*?)<\/sit:situationRecord>/g)) {
    const at = m[1], b = m[2]
    const tipo = at.match(/xsi:type="sit:(\w+)"/)?.[1] ?? ''
    const causa = uno(b, 'sit:causeType')
    const detalle = b.match(/<sit:detailedCauseType>\s*<sit:\w+>([^<]*)</)?.[1] ?? null
    // el subtipo concreto: roadClosed, narrowLanes, snow, fog, stationaryTraffic…
    const sub = [...b.matchAll(/<sit:(\w+Type)>([^<]*)<\/sit:\1>/g)].filter(([, k]) => k !== 'causeType' && k !== 'vehicleType').map(([, , v]) => v)
    const coords = [...b.matchAll(/<loc:latitude>([^<]+)<\/loc:latitude>\s*<loc:longitude>([^<]+)<\/loc:longitude>/g)].map(([, la, lo]) => [r5(+la), r5(+lo)])
    if (!coords.length) continue
    const kms = [...b.matchAll(/<lse:kilometerPoint>([^<]+)</g)].map(([, k]) => +k)
    inc.push({
      t: tipo, c: causa, d: detalle, s: sub.slice(0, 3), sev: uno(b, 'sit:severity'),
      v: uno(b, 'loc:roadName'), km: kms.length ? [Math.min(...kms), Math.max(...kms)] : null,
      m: uno(b, 'lse:municipality'), p: uno(b, 'lse:province'), dir: uno(b, 'lse:tpegDirectionRoad') ?? uno(b, 'loc:tpegDirection'),
      desde: uno(b, 'com:overallStartTime')?.slice(0, 16) ?? null, xy: coords.slice(0, 2),
    })
  }
  writeFileSync(`${DIR}/carreteras.json`, JSON.stringify({ fecha: ahora, inc }))
}

// 3) Aviones: varios círculos de 150-250 millas que cubren la península, Baleares y Canarias, sin repetidos
{
  const PUNTOS = [[40.4, -3.7, 250], [41.8, 1.5, 200], [37.4, -4.8, 200], [42.6, -7.6, 180], [39.4, 2.6, 160], [28.3, -15.8, 200]]
  const vistos = new Map()
  for (const [la, lo, r] of PUNTOS) {
    const j = await bajar(`adsb ${la},${lo}`, `https://api.adsb.lol/v2/point/${la}/${lo}/${r}`)
    for (const a of j?.ac ?? []) if (a.lat != null && !vistos.has(a.hex)) vistos.set(a.hex, a)
    await new Promise(s => setTimeout(s, 1200))
  }
  // [hex, vuelo, matrícula, tipo, altitud en pies o 'ground', velocidad en nudos, rumbo, lat, lon]
  const av = [...vistos.values()].filter(a => a.lat > 26.5 && a.lat < 45 && a.lon > -19.5 && a.lon < 5.5)
    .map(a => [a.hex, (a.flight ?? '').trim(), a.r ?? '', a.t ?? '', a.alt_baro ?? null, a.gs == null ? null : Math.round(a.gs), a.track == null ? null : Math.round(a.track), r5(a.lat), r5(a.lon)])
  writeFileSync(`${DIR}/aviones.json`, JSON.stringify({ fecha: ahora, av }))
}

writeFileSync(`${DIR}/estado.json`, JSON.stringify(estado))
// En la copia diaria (carpeta por defecto) se apunta un resumen para la portada
if (!process.argv[2]) try {
  const { readFileSync, existsSync } = await import('node:fs')
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const lee = (f) => JSON.parse(readFileSync(`${DIR}/${f}.json`, 'utf8'))
  const t = lee('trenes'), c = lee('carreteras'), a = lee('aviones')
  r.visor = { fecha: ahora, trenes: t.largos.length, cercanias: t.cerc.length, incidencias: c.inc.length, cortes: c.inc.filter(i => i.s.includes('roadClosed')).length, aviones: a.av.length }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { console.log('resumen visor:', e.message) }
console.log('directo', DIR, JSON.stringify(estado.fuentes))
