// Ciencia e innovación: cuánto invierte España en I+D, quién lo hace y quién lo paga, por comunidad,
// cuántas personas investigan (y cuántas son mujeres), en qué investiga el Estado y qué industrias investigan.
// Eurostat: rd_e_gerdtot (gasto en I+D por sector, % del PIB, millones), rd_e_gerdfund (quién lo paga),
// rd_e_gerdreg (por región NUTS 2), rd_p_persocc (investigadores), rd_p_femres (mujeres investigadoras),
// gba_nabsfin07 (presupuesto público de I+D por objetivo), rd_e_berdindr2 (I+D de las empresas por actividad).
// Escribe public/ciencia/data/ciencia.json, resumen.ciencia y fuentes/ciencia-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/ciencia/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function get(u, t = 180) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json() }
    catch (e) { if (i === 2) throw e; await espera(5000 * (i + 1)) }
  }
}
const EST = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
async function est(nombre, code, q = '') {
  const d = await get(`${EST}${code}?lang=en&${q}`)
  const ids = d.id, cats = ids.map(k => Object.keys(d.dimension[k].category.index)), size = d.size
  const filas = []
  for (const [k, v] of Object.entries(d.value ?? {})) { let i = +k; const f = { v }; for (let j = ids.length - 1; j >= 0; j--) { f[ids[j]] = cats[j][i % size[j]]; i = Math.floor(i / size[j]) } filas.push(f) }
  const etiquetas = Object.fromEntries(ids.map(k => [k, d.dimension[k].category.label]))
  log[nombre] = { filas: filas.length, dims: Object.fromEntries(ids.filter(k => k !== 'time' && k !== 'geo').map(k => [k, cats[ids.indexOf(k)].slice(0, 40)])) }
  return { filas, etiquetas }
}
const r1 = (v) => v == null ? null : Math.round(v * 10) / 10
const r2 = (v) => v == null ? null : Math.round(v * 100) / 100
/** Serie por año desde las filas ya filtradas */
const serie = (filas, años) => años.map(a => { const f = filas.find(x => x.time === a); return f ? f.v : null })
const añosDe = (filas, desde = 1995) => [...new Set(filas.map(f => f.time))].filter(a => +a >= desde).sort()
const datos = { fecha: new Date().toISOString().slice(0, 10) }

const PAIS = { EU27_2020: 'UE', BE: 'Bélgica', BG: 'Bulgaria', CZ: 'Chequia', DK: 'Dinamarca', DE: 'Alemania', EE: 'Estonia', IE: 'Irlanda', EL: 'Grecia', ES: 'España', FR: 'Francia', HR: 'Croacia', IT: 'Italia', CY: 'Chipre', LV: 'Letonia', LT: 'Lituania', LU: 'Luxemburgo', HU: 'Hungría', MT: 'Malta', NL: 'Países Bajos', AT: 'Austria', PL: 'Polonia', PT: 'Portugal', RO: 'Rumanía', SI: 'Eslovenia', SK: 'Eslovaquia', FI: 'Finlandia', SE: 'Suecia', NO: 'Noruega', CH: 'Suiza', UK: 'Reino Unido', IS: 'Islandia', TR: 'Turquía', US: 'Estados Unidos', JP: 'Japón', KR: 'Corea del Sur', CN_X_HK: 'China' }
const NUTS = { ES11: 'Galicia', ES12: 'Asturias', ES13: 'Cantabria', ES21: 'País Vasco', ES22: 'Navarra', ES23: 'La Rioja', ES24: 'Aragón', ES30: 'Madrid', ES41: 'Castilla y León', ES42: 'Castilla-La Mancha', ES43: 'Extremadura', ES51: 'Cataluña', ES52: 'C. Valenciana', ES53: 'Illes Balears', ES61: 'Andalucía', ES62: 'Murcia', ES63: 'Ceuta', ES64: 'Melilla', ES70: 'Canarias' }
const SECTOR = { BES: 'Empresas', GOV: 'Administración', HES: 'Universidades', PNP: 'Sin ánimo de lucro', ABR: 'Extranjero' }

// 1) Gasto en I+D en % del PIB, todos los países
try {
  const { filas } = await est('pib', 'rd_e_gerdtot', 'sectperf=TOTAL&unit=PC_GDP')
  const años = añosDe(filas)
  const series = {}
  for (const g of Object.keys(PAIS)) { const s = serie(filas.filter(f => f.geo === g), años).map(r2); if (s.some(v => v != null)) series[g] = s }
  datos.pib = { años, nombres: Object.fromEntries(Object.keys(series).map(g => [g, PAIS[g]])), series }
} catch (e) { log.avisos.push('pib: ' + e.message) }
await espera(1000)

// 2) Quién hace la I+D en España (millones de euros) y cuánto por habitante
try {
  const { filas } = await est('sectores', 'rd_e_gerdtot', 'geo=ES&unit=MIO_EUR')
  const años = añosDe(filas)
  datos.sectores = { años, lista: Object.entries(SECTOR).filter(([k]) => k !== 'ABR').map(([id, n]) => ({ id, n, v: serie(filas.filter(f => f.sectperf === id), años).map(v => v == null ? null : Math.round(v)) })), total: serie(filas.filter(f => f.sectperf === 'TOTAL'), años).map(v => v == null ? null : Math.round(v)) }
} catch (e) { log.avisos.push('sectores: ' + e.message) }
await espera(1000)

// 3) Quién lo paga (porcentaje del gasto, calculado sobre millones de euros), España y UE
const FONDO = { BES: 'Empresas', GOV: 'Administración', HES: 'Universidades', PNP: 'Sin ánimo de lucro', ROW: 'Extranjero' }
try {
  const { filas } = await est('fondos', 'rd_e_gerdfund', 'geo=ES&geo=EU27_2020&sectperf=TOTAL')
  const u = log.fondos.dims.unit ?? []
  const unidad = ['PC_TOT', 'MIO_EUR', 'MIO_NAC'].find(x => u.includes(x)) ?? u[0]
  const f = filas.filter(x => !x.unit || x.unit === unidad)
  const es = f.filter(x => x.geo === 'ES'), ue = f.filter(x => x.geo === 'EU27_2020'), años = añosDe(es)
  const parte = (fs, id) => años.map(a => { const t = fs.find(x => x.sectfund === 'TOTAL' && x.time === a)?.v, v = fs.find(x => x.sectfund === id && x.time === a)?.v; return t && v != null ? r1(unidad === 'PC_TOT' ? v : v / t * 100) : null })
  datos.fondos = { años, lista: Object.entries(FONDO).map(([id, n]) => ({ id, n, v: parte(es, id), ue: parte(ue, id) })) }
  log.fondosUnidad = unidad
} catch (e) { log.avisos.push('fondos: ' + e.message) }
await espera(1000)

// 4) Por comunidad (región NUTS 2): % del PIB y euros por habitante
try {
  const reg = {}
  for (const u of ['PC_GDP', 'EUR_HAB']) {
    const { filas } = await est('regiones_' + u, 'rd_e_gerdreg', `sectperf=TOTAL&unit=${u}`)
    const f = filas.filter(x => NUTS[x.geo])
    const años = añosDe(f, 2000)
    reg[u] = { años, v: Object.fromEntries(Object.entries(NUTS).map(([k, n]) => [n, serie(f.filter(x => x.geo === k), años).map(r2)])) }
    await espera(800)
  }
  datos.regiones = { años: reg.PC_GDP.años, pib: reg.PC_GDP.v, hab: reg.EUR_HAB?.años.length ? Object.fromEntries(Object.entries(reg.EUR_HAB.v).map(([n, s]) => [n, s.at(-1) ?? s.findLast?.(x => x != null) ?? null])) : {}, habAño: reg.EUR_HAB?.años.at(-1) }
} catch (e) { log.avisos.push('regiones: ' + e.message) }

// 5) Investigadores (equivalencia a jornada completa) por sector, y mujeres investigadoras
try {
  const { filas } = await est('investigadores', 'rd_p_persocc', 'geo=ES&geo=EU27_2020')
  const d = log.investigadores.dims
  const unidad = ['FTE', 'FTE_ADJ'].find(u => d.unit?.includes(u)) ?? d.unit?.[0]
  const prof = d.prof_pos?.includes('RSE') ? 'RSE' : d.prof_pos?.[0]
  const ok = (f) => (!d.unit || f.unit === unidad) && (!d.prof_pos || f.prof_pos === prof) && (!d.sex || f.sex === 'T')
  const es = filas.filter(f => f.geo === 'ES' && ok(f)), años = añosDe(es)
  datos.investigadores = { años, unidad, total: serie(es.filter(f => f.sectperf === 'TOTAL'), años).map(v => v == null ? null : Math.round(v)), lista: Object.entries(SECTOR).filter(([k]) => k !== 'ABR').map(([id, n]) => ({ id, n, v: serie(es.filter(f => f.sectperf === id), años).map(v => v == null ? null : Math.round(v)) })) }
  // Por cada mil personas activas, si la tabla lo trae
  const act = filas.filter(f => f.unit === 'PC_ACT_FTE' || f.unit === 'PER_THS_ACT')
  if (act.length) datos.investigadores.porMil = { es: serie(act.filter(f => f.geo === 'ES' && f.sectperf === 'TOTAL' && (!d.sex || f.sex === 'T') && (!d.prof_pos || f.prof_pos === prof)), años).map(r2), ue: serie(act.filter(f => f.geo === 'EU27_2020' && f.sectperf === 'TOTAL' && (!d.sex || f.sex === 'T') && (!d.prof_pos || f.prof_pos === prof)), años).map(r2), unidad: act[0].unit }
} catch (e) { log.avisos.push('investigadores: ' + e.message) }
await espera(1000)
// Mujeres investigadoras: de la misma tabla, mujeres sobre el total (personas físicas)
try {
  const { filas } = await est('mujeres', 'rd_p_persocc', 'geo=ES&geo=EU27_2020&prof_pos=RSE&unit=HC')
  const es = filas.filter(f => f.geo === 'ES'), años = añosDe(es)
  const pc = (g, s) => años.map(a => { const t = filas.find(f => f.geo === g && f.sectperf === s && f.sex === 'T' && f.time === a)?.v, m = filas.find(f => f.geo === g && f.sectperf === s && f.sex === 'F' && f.time === a)?.v; return t && m != null ? r1(m / t * 100) : null })
  datos.mujeres = { años, es: pc('ES', 'TOTAL'), ue: pc('EU27_2020', 'TOTAL'), sectores: Object.entries(SECTOR).filter(([k]) => k !== 'ABR').map(([id, n]) => ({ id, n, v: pc('ES', id).filter(v => v != null).at(-1) ?? null })) }
} catch (e) { log.avisos.push('mujeres: ' + e.message) }
await espera(1000)

// 6) En qué investiga el Estado: créditos presupuestarios públicos de I+D por objetivo (NABS 2007)
const NABS = [[/exploration and exploitation of the earth/i, 'La Tierra'], [/environment/i, 'Medio ambiente'], [/space/i, 'Espacio'], [/transport|telecommunication|infrastructure/i, 'Transporte e infraestructuras'], [/energy/i, 'Energía'], [/industrial production/i, 'Industria'], [/health/i, 'Salud'], [/agriculture/i, 'Agricultura'], [/education/i, 'Educación'], [/culture|recreation|religion/i, 'Cultura y medios'], [/political and social/i, 'Sociedad y política'], [/general university funds/i, 'Conocimiento (fondos universitarios)'], [/other than gu?uf|from other sources|non-oriented|other sources/i, 'Investigación no orientada'], [/defence/i, 'Defensa']]
try {
  const { filas, etiquetas } = await est('objetivos', 'gba_nabsfin07', 'geo=ES&unit=MIO_EUR')
  const años = añosDe(filas, 2007)
  const codigos = [...new Set(filas.map(f => f.nabs07))].filter(c => /^NABS\d\d$/.test(c))
  datos.objetivos = { años, lista: codigos.map(c => { const l = etiquetas.nabs07[c] ?? c; const n = NABS.find(([re]) => re.test(l))?.[1] ?? l; return { id: c, n, v: serie(filas.filter(f => f.nabs07 === c), años).map(v => v == null ? null : Math.round(v)) } }).filter(x => x.v.some(v => v)), total: serie(filas.filter(f => f.nabs07 === 'TOTAL'), años).map(v => v == null ? null : Math.round(v)) }
  log.nabs = codigos.map(c => [c, etiquetas.nabs07[c]])
} catch (e) { log.avisos.push('objetivos: ' + e.message) }
await espera(1000)

// 7) Qué industrias investigan: gasto en I+D de las empresas por actividad (divisiones CNAE)
const NACE = { C10: 'Alimentación', 'C10-C12': 'Alimentación, bebidas y tabaco', C13: 'Textil', C20: 'Química', C21: 'Farmacia', C22: 'Caucho y plásticos', C23: 'Minerales no metálicos', C24: 'Metalurgia', C25: 'Productos metálicos', C26: 'Electrónica e informática', C27: 'Material eléctrico', C28: 'Maquinaria', C29: 'Automóviles', C30: 'Otro material de transporte', 'C31-C33': 'Muebles y otras manufacturas', C32: 'Otras manufacturas', C33: 'Reparación e instalación', D35: 'Electricidad y gas', F41: 'Edificación', F42: 'Ingeniería civil', G46: 'Comercio mayorista', G47: 'Comercio minorista', H49: 'Transporte terrestre', J58: 'Edición', J61: 'Telecomunicaciones', J62: 'Programación', J63: 'Servicios de información', K64: 'Banca', K65: 'Seguros', M69: 'Jurídicas y contables', M70: 'Consultoría', M71: 'Arquitectura e ingeniería', M72: 'Investigación y desarrollo', M73: 'Publicidad', Q86: 'Sanidad', 'J62_J63': 'Programación e información', 'C30.3': 'Aeroespacial', 'C13-C15': 'Textil, ropa y cuero', 'C16-C18': 'Madera, papel e impresión', C19: 'Refino de petróleo', 'C25-C30': 'Metal, electrónica, maquinaria y vehículos', C31: 'Muebles', D35_E36: 'Electricidad, gas y agua', 'E37-E39': 'Residuos y saneamiento', H50: 'Transporte marítimo', H51: 'Transporte aéreo', H52: 'Almacenes y logística', H53: 'Correos y mensajería', 'J58-J60': 'Edición, cine y televisión', L68: 'Inmobiliarias', 'M69-M71': 'Consultoría, ingeniería y servicios jurídicos', 'M73-M75': 'Publicidad y otros servicios profesionales', N77: 'Alquiler de equipos', N78: 'Empleo temporal', N79: 'Agencias de viajes', N80: 'Seguridad privada', N81: 'Limpieza y jardinería', N82: 'Servicios de oficina', P85: 'Educación', Q87_Q88: 'Residencias y servicios sociales' }
try {
  const { filas, etiquetas } = await est('industrias', 'rd_e_berdindr2', 'geo=ES&unit=MIO_EUR')
  const divs = [...new Set(filas.map(f => f.nace_r2))].filter(c => /^[A-U]\d\d(?:[-_][A-U]?\d\d)?$/.test(c))
  const años = añosDe(filas, 2008)
  const lista = divs.map(c => ({ id: c, n: NACE[c] ?? etiquetas.nace_r2[c], v: serie(filas.filter(f => f.nace_r2 === c), años).map(v => v == null ? null : Math.round(v)) }))
  // si una agrupación (C10-C12) y sus partes (C10) vienen a la vez, se queda la agrupación
  const tapadas = new Set(lista.filter(x => /-/.test(x.id)).flatMap(x => { const [a, b] = x.id.split('-'); const L = a[0], i = +a.slice(1), j = +b.replace(/\D/g, ''); return Array.from({ length: j - i + 1 }, (_, k) => L + String(i + k).padStart(2, '0')) }))
  datos.industrias = { años, lista: lista.filter(x => !tapadas.has(x.id) && x.v.some(v => v)) }
} catch (e) { log.avisos.push('industrias: ' + e.message) }

writeFileSync(here('../public/ciencia/data/ciencia.json'), JSON.stringify(datos))
const ult = (s) => { if (!s) return [null, null]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const [i, v] = ult(datos.pib?.series.ES), [, ue] = ult(datos.pib?.series.EU27_2020)
  const [j, inv] = ult(datos.investigadores?.total)
  const serieES = datos.pib?.series.ES ?? []
  r.ciencia = { pib: v, pibUE: ue, año: i != null ? datos.pib.años[i] : null, investigadores: inv, invAño: j != null ? datos.investigadores.años[j] : null, serie: serieES.slice(-15), mujeres: ult(datos.mujeres?.es)[1] }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/ciencia-log.json'), JSON.stringify(log, null, 1))
console.log('ciencia', Object.keys(datos), log.avisos)
