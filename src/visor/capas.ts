// Datos y textos del visor en directo: lectura de la rama `directo` (o la copia de la web) y traducción de los
// códigos de la DGT y de Renfe a palabras.

export type Trenes = { fecha: string; renfe: string | null; largos: [string, number, number, number | null, string, string, string | null, string, string, number][]; cerc: [string, number, number, string][]; avisos: string[] }
export type Incidencia = { t: string; c: string | null; d: string | null; s: string[]; sev: string | null; v: string | null; km: [number, number] | null; m: string | null; p: string | null; dir: string | null; desde: string | null; xy: [number, number][] }
export type Carreteras = { fecha: string; inc: Incidencia[] }
export type Aviones = { fecha: string; av: [string, string, string, string, number | 'ground' | null, number | null, number | null, number, number][] }
export type Estaciones = { dia: string; est: Record<string, [string, number, number]>; tipo: Record<string, string> }
export type Lectura<T> = { d: T; directo: boolean }

const RAW = 'https://raw.githubusercontent.com/Sermase/Espana-en-datos/directo/'

/** Primero el directo (rama `directo`, cada ~10 min); si no se puede leer, la copia que va con la web. */
export async function leer<T>(f: string): Promise<Lectura<T> | null> {
  try {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 8000)
    const r = await fetch(`${RAW}${f}.json?m=${Math.floor(Date.now() / 120000)}`, { signal: c.signal, cache: 'no-store' })
    clearTimeout(t)
    if (r.ok) return { d: await r.json() as T, directo: true }
  } catch { /* sin red o bloqueado: copia */ }
  try { const r = await fetch(`./data/${f}.json`); if (r.ok) return { d: await r.json() as T, directo: false } } catch { /* nada */ }
  return null
}

// ---- Carreteras ----
export type Cat = 'corte' | 'accidente' | 'obstaculo' | 'retencion' | 'tiempo' | 'obras' | 'otras'
export const CATS: { id: Cat; n: string; c: string }[] = [
  { id: 'corte', n: 'Cortes', c: '#ff5b5b' },
  { id: 'accidente', n: 'Accidentes', c: '#ff9a3d' },
  { id: 'obstaculo', n: 'Vehículos parados y obstáculos', c: '#d9a3ff' },
  { id: 'retencion', n: 'Retenciones', c: '#ffd166' },
  { id: 'tiempo', n: 'Nieve, hielo, niebla', c: '#8fd3ff' },
  { id: 'obras', n: 'Obras', c: '#a89f8a' },
  { id: 'otras', n: 'Otras', c: '#7fa3b3' },
]
export function categoria(i: Incidencia): Cat {
  const s = i.s.join(' ')
  if (/roadClosed|carriagewayClosures|closed/i.test(s)) return 'corte'
  if (i.c === 'accident' || /vehicleOnFire/.test(`${i.d} ${s}`)) return 'accidente'
  if (/Obstruction/.test(i.t) || /vehicle|animal|object|obstruction/i.test(`${i.c} ${i.d}`)) return 'obstaculo'
  if (i.t === 'AbnormalTraffic' || /traffic|congestion|queu/i.test(`${i.c} ${s}`)) return 'retencion'
  if (/PoorEnvironment|Winter|NonWeather/.test(i.t) || /snow|ice|fog|wind|rain|flood|chain|slippery|visibility|weather/i.test(`${i.c} ${i.d} ${s}`)) return 'tiempo'
  if (i.c === 'roadMaintenance' || /roadworks|maintenance/i.test(s)) return 'obras'
  return 'otras'
}
const PAL: Record<string, string> = {
  roadClosed: 'Carretera cortada', carriagewayClosures: 'Calzada cortada', laneClosures: 'Carriles cortados', narrowLanes: 'Carriles estrechos',
  singleAlternateLineTraffic: 'Paso alternativo', lanesDeviated: 'Carriles desviados', roadworks: 'Obras', maintenanceWork: 'Mantenimiento',
  newRoadworksLayout: 'Obras con nuevo trazado', weightRestrictionInOperation: 'Limitación de peso', damagedRoadSurface: 'Firme dañado',
  doNotUseSpecifiedLanesOrCarriageways: 'No usar algunos carriles', useOfSpecifiedLanesOrCarriagewaysAllowed: 'Uso de carriles concretos',
  speedRestrictionInOperation: 'Velocidad limitada', snow: 'Nieve', ice: 'Hielo', blackIce: 'Placas de hielo', fog: 'Niebla', denseFog: 'Niebla densa',
  strongWinds: 'Viento fuerte', heavyRain: 'Lluvia fuerte', flooding: 'Inundación', snowChainsMandatory: 'Cadenas obligatorias',
  snowChainsOrTyresRecommended: 'Cadenas recomendadas', stationaryTraffic: 'Tráfico detenido', queuingTraffic: 'Retención', slowTraffic: 'Tráfico lento',
  heavyTraffic: 'Tráfico denso', accident: 'Accidente', vehicleOnFire: 'Vehículo ardiendo', brokenDownVehicle: 'Vehículo averiado',
  objectOnTheRoad: 'Objeto en la calzada', vehicleStuck: 'Vehículo detenido', vehicleObstruction: 'Vehículo en la vía', obstruction: 'Obstáculo', snowfall: 'Nevada', other: 'Otra incidencia', animalsOnTheRoad: 'Animales en la calzada', roadMaintenance: 'Mantenimiento de la vía',
  infrastructureDamageObstruction: 'Daños en la vía', poorEnvironment: 'Mal tiempo', environmentalObstruction: 'Obstáculo natural',
  rockfalls: 'Desprendimientos', landslips: 'Corrimiento de tierras', slipperyRoad: 'Calzada deslizante', mudOnRoad: 'Barro en la calzada',
  overtakingBanned: 'Prohibido adelantar', trafficBeingManuallyDirected: 'Tráfico regulado por agentes', contraflow: 'Contraflujo',
  roadClosedToTrucks: 'Cortada a camiones', restriction: 'Restricción',
}
export const palabra = (k: string | null) => !k ? '' : PAL[k] ?? k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase())
export function texto(i: Incidencia) {
  const vistos = new Set<string>(), partes: string[] = []
  for (const k of [...i.s, i.d, i.c]) { const p = palabra(k); if (p && !vistos.has(p)) { vistos.add(p); partes.push(p) } }
  return partes.slice(0, 3).join(' · ')
}
export const SENTIDO: Record<string, string> = { both: 'ambos sentidos', positive: 'sentido creciente', negative: 'sentido decreciente', unknown: '', allDirections: 'todos los sentidos' }

// ---- Trenes ----
export const RETRASO = [
  { max: 5, n: 'A su hora (0-5 min)', c: '#4cd38a' },
  { max: 15, n: 'Retraso de 6 a 15 min', c: '#ffc94d' },
  { max: 1e9, n: 'Más de 15 min', c: '#ff6b5b' },
]
export const colorRetraso = (r: number | null) => r == null ? '#9fb3bd' : RETRASO.find(x => r <= x.max)!.c
export const CERCANIAS = '#8fb4ff'

// ---- Aviones ----
export const ALTURAS = [
  { max: 0, n: 'En tierra', c: '#7d8f98' },
  { max: 10000, n: 'Menos de 3.000 m', c: '#ffd9a3' },
  { max: 25000, n: '3.000 a 7.600 m', c: '#ff9f6e' },
  { max: 1e9, n: 'Más de 7.600 m', c: '#f06292' },
]
export const colorAltura = (a: number | 'ground' | null) => a === 'ground' || a == null || a <= 0 ? ALTURAS[0].c : ALTURAS.find(x => a <= x.max)!.c

export const haceMin = (iso: string) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `el ${new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}` }
