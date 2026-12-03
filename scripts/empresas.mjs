// Empresas e industria: cuántas hay y de qué tamaño, las que se crean y se disuelven, y lo que fabrica la industria.
// INE: Directorio Central de Empresas (DIRCE: tabla 302 por provincia desde 1999, 39374 por provincia y estrato de asalariados),
// Sociedades mercantiles (13913 constituidas y 13915 disueltas, mensual desde 1995; 13916 por provincia; 24463 saldo por sector),
// Índice de Producción Industrial corregido de calendario y estacionalidad (60280).
// Eurostat: índices trimestrales de altas de empresas y declaraciones de quiebra (sts_rb_q).
// Escribe public/empresas/data/empresas.json, resumen.empresas y fuentes/empresas-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/empresas/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
async function get(u, t = 240) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (espana-en-datos; GitHub Actions)' }, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json() }
    catch (e) { if (i === 2) throw e; await espera(5000 * (i + 1)) }
  }
}
const INE = 'https://servicios.ine.es/wstempus/js/ES'
const tabla = async (id, nult) => { const d = await get(`${INE}/DATOS_TABLA/${id}?nult=${nult}`); log['t' + id] = d.length; return d }
const mes = (v) => `${v.Anyo}-${String(v.FK_Periodo).padStart(2, '0')}`
// Nombre del INE → código de provincia (el mismo criterio que src/geo/provincias.ts)
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
const ALIAS = {
  alava: '01', araba: '01', albacete: '02', alicante: '03', alacant: '03', almeria: '04', avila: '05', badajoz: '06', balears: '07', baleares: '07', barcelona: '08', burgos: '09', caceres: '10',
  cadiz: '11', castellon: '12', castello: '12', 'ciudad real': '13', cordoba: '14', coruna: '15', cuenca: '16', girona: '17', gerona: '17', granada: '18', guadalajara: '19', gipuzkoa: '20', guipuzcoa: '20',
  huelva: '21', huesca: '22', jaen: '23', leon: '24', lleida: '25', lerida: '25', rioja: '26', lugo: '27', madrid: '28', malaga: '29', murcia: '30', navarra: '31', ourense: '32', orense: '32',
  asturias: '33', palencia: '34', palmas: '35', pontevedra: '36', salamanca: '37', 'santa cruz de tenerife': '38', cantabria: '39', segovia: '40', sevilla: '41', soria: '42', tarragona: '43',
  teruel: '44', toledo: '45', valencia: '46', valladolid: '47', bizkaia: '48', vizcaya: '48', zamora: '49', zaragoza: '50', ceuta: '51', melilla: '52',
}
function codProv(nombre) {
  for (let p of nombre.split('/').map(norm)) {
    const m = p.match(/^(.*) (a|el|la|las|los|illes)$/); if (m) p = m[1]
    p = p.replace(/^(a|el|la|las|los|illes) /, '')
    if (ALIAS[p]) return ALIAS[p]
    const k = Object.keys(ALIAS).find(a => p === a || p.startsWith(a + ' ')); if (k) return ALIAS[k]
  }
  return null
}
const datos = { fecha: new Date().toISOString().slice(0, 10) }

// 1) DIRCE: empresas totales desde 1999 y por provincia; tamaño por asalariados
try {
  const d = await tabla(302, 40)
  const nac = d.find(s => /^Nacional\. Total\. Total\.?\s*$/.test(s.Nombre.trim()))
  datos.total = nac.Data.map(v => [v.Anyo, v.Valor]).sort((a, b) => a[0] - b[0])
  // Cada serie: sus trozos separados por punto; la provincia es el trozo que se reconoce y el resto debe ser «Total»
  const trozos = (s) => s.Nombre.split('.').map(x => x.trim()).filter(Boolean)
  const provDe = (s) => { const t = trozos(s), c = t.map(codProv).find(Boolean); return c && t.filter(x => !codProv(x)).every(x => /^(Total|Illes|A|La|Las|El|Los)$|^Total/.test(x)) ? c : null }
  log.nombres302 = d.slice(0, 12).map(s => s.Nombre)
  datos.provincias = Object.fromEntries(d.map(s => [provDe(s), s]).filter(([c]) => c).map(([c, s]) => [c, s.Data.map(v => [v.Anyo, v.Valor]).sort((a, b) => a[0] - b[0]).slice(-2)]))
  log.provincias = Object.keys(datos.provincias).length; log.sinProv = d.filter(s => !provDe(s) && !/^Nacional/.test(s.Nombre)).map(s => s.Nombre).filter(n => / Total\.?\s*$/.test(n)).slice(0, 8)
} catch (e) { log.avisos.push('dirce: ' + e.message) }
try {
  const d = await tabla(39374, 2)
  const nac = d.filter(s => /^Nacional\./.test(s.Nombre) && !/Nacional\. Total\./.test(s.Nombre))
  const ult = Math.max(...nac.flatMap(s => s.Data.map(v => v.Anyo)))
  datos.tamaño = { año: ult, estratos: nac.map(s => ({ n: s.Nombre.split('.')[1].trim(), v: s.Data.find(v => v.Anyo === ult)?.Valor ?? 0, ant: s.Data.find(v => v.Anyo === ult - 1)?.Valor ?? null })) }
  // Por provincia: parte de empresas sin asalariados
  const sin = d.filter(s => /\. Sin asalariados\./.test(s.Nombre) && !/^Nacional/.test(s.Nombre))
  log.nombres39374 = sin.slice(0, 4).map(s => s.Nombre)
  datos.sinAsalariados = Object.fromEntries(sin.map(s => { const c = s.Nombre.split('.').map(x => codProv(x.trim())).find(Boolean); const t = datos.provincias?.[c]?.at(-1)?.[1]; const v = s.Data.find(x => x.Anyo === ult)?.Valor; return [c, t && v ? Math.round(v / t * 1000) / 10 : null] }).filter(([c]) => c))
} catch (e) { log.avisos.push('tamaño: ' + e.message) }

// 2) Sociedades mercantiles: constituidas y disueltas cada mes desde 1995
try {
  const c = (await tabla(13913, 400)).find(s => /Total Nacional/.test(s.Nombre) && /Número de Sociedades/.test(s.Nombre))
  const x = (await tabla(13915, 400)).find(s => /Total Nacional/.test(s.Nombre) && /Número de Sociedades/.test(s.Nombre))
  const mc = new Map(c.Data.map(v => [mes(v), v.Valor])), mx = new Map(x.Data.map(v => [mes(v), v.Valor]))
  const meses = [...new Set([...mc.keys(), ...mx.keys()])].filter(m => mc.has(m)).sort()
  datos.sociedades = { meses, creadas: meses.map(m => mc.get(m) ?? null), disueltas: meses.map(m => mx.get(m) ?? null) }
} catch (e) { log.avisos.push('sociedades: ' + e.message) }
try {
  const d = await tabla(13916, 12)
  const s = d.filter(x => /Sociedades Constitu/.test(x.Nombre) && /Número de Sociedades/.test(x.Nombre) && !/Total Nacional/.test(x.Nombre))
  datos.creadasProv = Object.fromEntries(s.map(x => [codProv(x.Nombre.split('.')[0]), x.Data.reduce((t, v) => t + (v.Valor ?? 0), 0)]).filter(([k]) => k))
  log.creadasProv = Object.keys(datos.creadasProv).length
} catch (e) { log.avisos.push('creadasProv: ' + e.message) }
try {
  const d = await tabla(24463, 12)
  datos.sectores = d.filter(x => /Total Nacional/.test(x.Nombre) && /Saldo neto/.test(x.Nombre) && /^Número/.test(x.Nombre)).map(x => ({ n: x.Nombre.split('.')[3].trim(), v: x.Data.reduce((t, v) => t + (v.Valor ?? 0), 0) })).filter(x => !/^Total/.test(x.n)).sort((a, b) => b.v - a.v)
} catch (e) { log.avisos.push('sectores: ' + e.message) }

// 3) Índice de producción industrial, corregido de calendario y estacionalidad (2021 = 100)
try {
  const d = await tabla(60280, 450)
  log.nombres60280 = d.slice(0, 12).map(s => s.Nombre)
  const ind = d.filter(s => /Total Nacional/.test(s.Nombre) && /Índice/.test(s.Nombre) && !/Variaci/.test(s.Nombre))
  const meses = [...new Set(ind.flatMap(s => s.Data.map(mes)))].sort()
  datos.ipi = { meses, series: ind.map(s => { const m = new Map(s.Data.map(v => [mes(v), v.Valor])); return { n: s.Nombre.split('.').map(x => x.trim()).find(x => x && !/Total Nacional|Índice|orregid|Original|ajustados/.test(x)) ?? s.Nombre, v: meses.map(x => m.get(x) ?? null) } }) }
  log.ipi = datos.ipi.series.map(s => s.n)
} catch (e) { log.avisos.push('ipi: ' + e.message) }

// 4) Altas de empresas y quiebras (Eurostat, índice 2021 = 100, desestacionalizado)
try {
  const d = await get('https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/sts_rb_q?lang=en&geo=ES&s_adj=SCA&unit=I21&nace_r2=B-S_X_O_S94')
  const ids = d.id, cats = ids.map(k => Object.keys(d.dimension[k].category.index)), size = d.size, filas = []
  for (const [k, v] of Object.entries(d.value ?? {})) { let i = +k; const f = { v }; for (let j = ids.length - 1; j >= 0; j--) { f[ids[j]] = cats[j][i % size[j]]; i = Math.floor(i / size[j]) } filas.push(f) }
  const ts = [...new Set(filas.map(f => f.time))].sort()
  datos.quiebras = { trimestres: ts, altas: ts.map(t => filas.find(f => f.time === t && f.indic_bt === 'REG')?.v ?? null), quiebras: ts.map(t => filas.find(f => f.time === t && f.indic_bt === 'BKRT')?.v ?? null) }
} catch (e) { log.avisos.push('quiebras: ' + e.message) }

writeFileSync(here('../public/empresas/data/empresas.json'), JSON.stringify(datos))
try {
  const R = here('../src/resumen.json'), r = existsSync(R) ? JSON.parse(readFileSync(R, 'utf8')) : {}
  const s = datos.sociedades, n = s ? s.meses.length : 0
  r.empresas = { total: datos.total?.at(-1)?.[1] ?? null, año: datos.total?.at(-1)?.[0] ?? null, creadas12: s ? s.creadas.slice(-12).reduce((a, b) => a + (b ?? 0), 0) : null, mes: s?.meses.at(-1) ?? null, serie: s ? s.creadas.slice(-24).map((c, i) => [c, s.disueltas[n - 24 + i]]) : [] }
  writeFileSync(R, JSON.stringify(r, null, 1) + '\n'); log.resumen = r.empresas
} catch (e) { log.avisos.push('resumen: ' + e.message) }
writeFileSync(here('../fuentes/empresas-log.json'), JSON.stringify(log, null, 1))
console.log('ok', log.avisos)
