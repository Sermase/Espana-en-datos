// Empresas e industria: cuántas hay y de qué tamaño, las que se crean y se disuelven, y lo que fabrica la industria.
// INE: Directorio Central de Empresas (DIRCE: tabla 302 por provincia desde 1999, 39374 por provincia y estrato de asalariados),
// Sociedades mercantiles (13913 constituidas y 13915 disueltas, mensual desde 1995; 13916 por provincia; 24463 saldo por sector),
// Índice de Producción Industrial corregido de calendario y estacionalidad (60280).
// Eurostat: índices trimestrales de altas de empresas y declaraciones de quiebra (sts_rb_q); valor añadido por actividad (nama_10_a64) y
// contribución de cada sector al crecimiento (nama_10_a10). INE: Encuesta Industrial Anual de Productos (80327/79268) e IPI por rama (60282).
// Wikidata (CC0): ingresos declarados de las grandes empresas españolas.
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

// 5) Qué producimos: valor añadido de cada actividad desde 1995 (Eurostat nama_10_a64, millones de euros corrientes),
// agrupado en diez grandes sectores, y contribución de cada sector al crecimiento del PIB (nama_10_a10).
const ARBOL = [
  ['A', 'Agricultura y pesca', { A01: 'Agricultura y ganadería', A02: 'Silvicultura', A03: 'Pesca y acuicultura' }],
  ['B-E', 'Industria y energía', { B: 'Minería', 'C10-C12': 'Alimentación, bebidas y tabaco', 'C13-C15': 'Textil, confección y calzado', C16: 'Madera y corcho', C17: 'Papel', C18: 'Artes gráficas', C19: 'Refino de petróleo', C20: 'Química', C21: 'Farmacia', C22: 'Caucho y plásticos', C23: 'Cerámica, vidrio y cemento', C24: 'Metalurgia', C25: 'Productos metálicos', C26: 'Electrónica e informática', C27: 'Material eléctrico', C28: 'Maquinaria', C29: 'Automóvil', C30: 'Trenes, barcos y aviones', C31_C32: 'Muebles y otras manufacturas', C33: 'Reparación e instalación de maquinaria', D35: 'Electricidad y gas', E36: 'Agua', 'E37-E39': 'Residuos y saneamiento' }],
  ['F', 'Construcción', { F: 'Construcción' }],
  ['G-I', 'Comercio, transporte y hostelería', { G45: 'Venta y reparación de vehículos', G46: 'Comercio mayorista', G47: 'Comercio minorista', H49: 'Transporte por tierra', H50: 'Transporte marítimo', H51: 'Transporte aéreo', H52: 'Almacenes y logística', H53: 'Correos y mensajería', I: 'Hostelería' }],
  ['J', 'Información y comunicaciones', { J58: 'Edición', J59_J60: 'Cine, televisión y radio', J61: 'Telecomunicaciones', J62_J63: 'Programación e informática' }],
  ['K', 'Finanzas y seguros', { K64: 'Banca', K65: 'Seguros', K66: 'Otros servicios financieros' }],
  ['L', 'Inmobiliarias', { L68: 'Inmobiliarias' }],
  ['M_N', 'Servicios profesionales', { M69_M70: 'Jurídicos, contables y consultoría', M71: 'Arquitectura e ingeniería', M72: 'Investigación', M73: 'Publicidad', M74_M75: 'Otros profesionales y veterinarios', N77: 'Alquiler', N78: 'Empleo y selección', N79: 'Agencias de viajes', 'N80-N82': 'Seguridad, limpieza y apoyo a empresas' }],
  ['O-Q', 'Administración, educación y sanidad', { O84: 'Administración pública y defensa', P85: 'Educación', Q86: 'Sanidad', Q87_Q88: 'Servicios sociales' }],
  ['R-U', 'Ocio y otros servicios', { 'R90-R92': 'Cultura y juego', R93: 'Deporte y ocio', S94: 'Asociaciones', S95: 'Reparación de ordenadores y enseres', S96: 'Otros servicios personales', T: 'Hogares que emplean' }],
]
async function est(code, q) {
  const d = await get(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${code}?lang=en&geo=ES&${q}`)
  const ids = d.id, cats = ids.map(k => Object.keys(d.dimension[k].category.index)), size = d.size, filas = []
  for (const [k, v] of Object.entries(d.value ?? {})) { let i = +k; const f = { v }; for (let j = ids.length - 1; j >= 0; j--) { f[ids[j]] = cats[j][i % size[j]]; i = Math.floor(i / size[j]) } filas.push(f) }
  return filas
}
try {
  const f = await est('nama_10_a64', 'na_item=B1G&unit=CP_MEUR')
  const años = [...new Set(f.map(x => x.time))].sort()
  const val = (c) => años.map(t => { const v = f.find(x => x.nace_r2 === c && x.time === t)?.v; return v == null ? null : Math.round(v) })
  datos.vab = { años, total: val('TOTAL'), grupos: ARBOL.map(([id, n, hojas]) => {
    const g = val(id), hs = Object.entries(hojas).map(([h, hn]) => ({ id: h, n: hn, v: h === id ? g : val(h) }))
    // si las hojas no suman el grupo (años sin detalle), la diferencia va a «Otros»
    const resto = años.map((_, i) => { const s = hs.reduce((a, x) => a + (x.v[i] ?? 0), 0); return g[i] != null && g[i] - s > Math.abs(g[i]) * 0.005 ? g[i] - s : 0 })
    if (resto.some(x => x > 0)) hs.push({ id: id + '_x', n: 'Sin detalle', v: resto })
    return { id, n, v: g, hojas: hs }
  }) }
  log.vab = { años: [años[0], años.at(-1)], grupos: datos.vab.grupos.length }
} catch (e) { log.avisos.push('vab: ' + e.message) }
try {
  const f = await est('nama_10_a10', 'na_item=B1G&unit=CON_PPCH_PRE')
  const años = [...new Set(f.map(x => x.time))].sort().filter(t => +t >= 1996)
  datos.tiran = { años, sectores: ARBOL.map(([id, n]) => ({ id, n, v: años.map(t => f.find(x => x.nace_r2 === id && x.time === t)?.v ?? null) })), total: años.map(t => f.find(x => x.nace_r2 === 'TOTAL' && x.time === t)?.v ?? null) }
} catch (e) { log.avisos.push('tiran: ' + e.message) }

// 6) Lo que sale de las fábricas: Encuesta Industrial Anual de Productos (valor en miles de euros y cantidad)
try {
  // El INE publica una tabla por edición: se buscan todas las de la operación y se unen por nombre de producto
  let ids = [80327, 79268]
  try {
    const ops = await get(`${INE}/OPERACIONES_DISPONIBLES`)
    const op = ops.find(o => /Industrial Anual de Productos/i.test(o.Nombre))
    log.eiapOp = op ? [op.Id, op.Codigo, op.Nombre] : null
    if (op) {
      const ts = await get(`${INE}/TABLAS_OPERACION/${op.Id}`)
      log.eiapTablas = ts.map(t => [t.Id, t.Nombre]).slice(0, 80)
      const more = ts.filter(t => /product/i.test(t.Nombre) && !/variaci|comunidad|auton/i.test(t.Nombre)).map(t => t.Id)
      ids = [...new Set([...ids, ...more])].slice(0, 30)
    }
  } catch (e) { log.avisos.push('eiap operación: ' + e.message) }
  const todas = [], añosT = new Set()
  for (const id of ids) {
    try { const d = await tabla(id, 20); const ok = d.filter(s => / - [^.]+?\. Total Nacional\. (Dato base|Valor total)\.?\s*$/.test(s.Nombre)); const a = new Set(ok.flatMap(s => (s.Data ?? []).map(v => v.Anyo))); log['eiap' + id] = [...a].sort(); if (ok.length) { todas.push(...ok); a.forEach(x => añosT.add(x)) } } catch (e) { log.avisos.push('eiap ' + id + ': ' + e.message) }
  }
  const mejor = todas.length ? { id: ids.join(','), d: todas, años: añosT } : null
  if (mejor) {
    const años = [...mejor.años].sort()
    const m = new Map()
    for (const s of mejor.d) {
      const mm = s.Nombre.match(/^(.*) - ([^.]+?)\. Total Nacional\. (Dato base|Valor total)\.?\s*$/); if (!mm) continue
      const [, nombre, unidad, tipo] = mm
      const clave = norm(nombre) + '|' + unidad.trim().toLowerCase()
      const p = m.get(clave) ?? { n: nombre.replace(/\s+/g, ' ').trim(), u: unidad.trim(), valor: años.map(() => null), cant: años.map(() => null) }
      for (const v of s.Data ?? []) { const i = años.indexOf(v.Anyo); if (i >= 0 && v.Valor != null) (tipo === 'Valor total' ? p.valor : p.cant)[i] = v.Valor }
      m.set(clave, p)
    }
    const k = años.length - 1
    const ps = [...m.values()].filter(p => (p.valor[k] ?? 0) > 0).sort((a, b) => b.valor[k] - a.valor[k])
    datos.productos = { tabla: mejor.id, años, total: ps.length, lista: ps.slice(0, 400) }
    log.productos = { años: [años[0], años[k]], n: ps.length, top: ps.slice(0, 8).map(p => p.n.slice(0, 50) + ' ' + p.valor[k]) }
  }
} catch (e) { log.avisos.push('productos: ' + e.message) }

// 7) Producción industrial por rama, mensual (corregida de calendario y estacionalidad)
try {
  const d = await tabla(60282, 450)
  const ind = d.filter(s => /Total Nacional/.test(s.Nombre) && /Índice/.test(s.Nombre) && !/Variaci/.test(s.Nombre))
  const meses = [...new Set(ind.flatMap(s => s.Data.map(mes)))].sort()
  datos.ipiRamas = { meses, series: ind.map(s => { const m = new Map(s.Data.map(v => [mes(v), v.Valor])); return { n: s.Nombre.split('.').map(x => x.trim()).find(x => x && !/Total Nacional|Índice|orregid|Original|ajustados/.test(x)) ?? s.Nombre, v: meses.map(x => m.get(x) ?? null) } }).filter(s => s.v.filter(x => x != null).length > 24) }
  log.ipiRamas = datos.ipiRamas.series.length
} catch (e) { log.avisos.push('ipiRamas: ' + e.message) }

// 8) Las grandes: empresas de España con ingresos declarados en Wikidata (CC0), en euros (las pesetas, convertidas)
try {
  const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)', accept: 'application/sparql-results+json' }
  const q = `SELECT ?c ?cLabel ?v ?u ?t WHERE { VALUES ?u { wd:Q4916 wd:Q61871 } ?st psv:P2139 [wikibase:quantityAmount ?v; wikibase:quantityUnit ?u]. FILTER(?v > 500000000)
    ?c p:P2139 ?st. ?st pq:P585 ?t. { ?c wdt:P17 wd:Q29 } UNION { ?c wdt:P159/wdt:P17 wd:Q29 } SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }`
  // Anotaciones de Wikidata que no son ingresos de una empresa española (el grupo extranjero entero, activos en vez de ingresos)
  const MAL = new Set(['Grupo Danone', 'Caja de Ingenieros'])
  let j = null
  for (let i = 0; i < 3 && !j; i++) { try { const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: UA, signal: AbortSignal.timeout(90000) }); const t = await r.text(); j = JSON.parse(t) } catch (e) { log.avisos.push('grandes intento ' + i + ': ' + e.message.slice(0, 80)); await espera(8000) } }
  if (j) {
    const m = new Map()
    for (const x of j.results.bindings) {
      const id = x.c.value.split('/').pop(), a = +x.t.value.slice(0, 4), eur = x.u.value.endsWith('Q61871') ? +x.v.value / 166.386 : +x.v.value
      if (/^Q\d+$/.test(x.cLabel.value) || a < 1990 || MAL.has(x.cLabel.value)) continue
      const e = m.get(id) ?? { id, n: x.cLabel.value, v: {} }; e.v[a] = Math.max(e.v[a] ?? 0, Math.round(eur / 1e6)); m.set(id, e)
    }
    const vistos = new Set()
    datos.grandes = [...m.values()].filter(e => Object.keys(e.v).length >= 1 && !vistos.has(e.n) && vistos.add(e.n))
    log.grandes = { n: datos.grandes.length, top: datos.grandes.map(e => [e.n, Math.max(...Object.values(e.v))]).sort((a, b) => b[1] - a[1]).slice(0, 25) }
  }
  // Sonda: qué tiene Wikidata de las grandes que faltan (unidad y fecha de cada dato de ingresos)
  try {
    const nom = ['Repsol', 'Banco Santander', 'BBVA', 'Mercadona', 'El Corte Inglés', 'CaixaBank', 'Naturgy', 'Ferrovial', 'Mapfre', 'Cepsa', 'Moeve', 'Acciona', 'Aena', 'Banco Sabadell']
    const q2 = `SELECT ?c ?l ?v ?uLabel ?t WHERE { VALUES ?l { ${nom.map(n => `"${n}"@es`).join(' ')} } ?c rdfs:label ?l. OPTIONAL { ?c p:P2139 ?st. ?st psv:P2139 [wikibase:quantityAmount ?v; wikibase:quantityUnit ?u]. OPTIONAL { ?st pq:P585 ?t } } SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". } }`
    const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q2), { headers: UA, signal: AbortSignal.timeout(90000) })
    log.sondaGrandes = (await r.json()).results.bindings.map(x => [x.c.value.split('/').pop(), x.l.value, x.v?.value, x.uLabel?.value, x.t?.value?.slice(0, 4)])
  } catch (e) { log.avisos.push('sonda grandes: ' + e.message) }
  // Sonda: listas de mayores empresas en Wikipedia (por si sirven de fuente con años)
  try {
    log.sondaWiki = {}
    for (const [w, q] of [['es', 'Anexo empresas más grandes de España facturación'], ['en', 'List of largest companies in Spain']]) {
      const r = await fetch(`https://${w}.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=8&srsearch=${encodeURIComponent(q)}`, { headers: UA })
      log.sondaWiki[w] = (await r.json()).query.search.map(x => x.title)
    }
    const raw = await (await fetch('https://en.wikipedia.org/w/index.php?action=raw&title=List_of_largest_Spanish_companies', { headers: UA })).text()
    log.sondaWiki.enRaw = raw.slice(0, 12000)
  } catch (e) { log.avisos.push('sonda wiki grandes: ' + e.message) }
} catch (e) { log.avisos.push('grandes: ' + e.message) }

writeFileSync(here('../public/empresas/data/empresas.json'), JSON.stringify(datos))
try {
  const R = here('../src/resumen.json'), r = existsSync(R) ? JSON.parse(readFileSync(R, 'utf8')) : {}
  const s = datos.sociedades, n = s ? s.meses.length : 0
  r.empresas = { total: datos.total?.at(-1)?.[1] ?? null, año: datos.total?.at(-1)?.[0] ?? null, creadas12: s ? s.creadas.slice(-12).reduce((a, b) => a + (b ?? 0), 0) : null, mes: s?.meses.at(-1) ?? null, serie: s ? s.creadas.slice(-24).map((c, i) => [c, s.disueltas[n - 24 + i]]) : [] }
  writeFileSync(R, JSON.stringify(r, null, 1) + '\n'); log.resumen = r.empresas
} catch (e) { log.avisos.push('resumen: ' + e.message) }
writeFileSync(here('../fuentes/empresas-log.json'), JSON.stringify(log, null, 1))
console.log('ok', log.avisos)
