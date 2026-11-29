// Migraciones: quién llega a España, quién se va y de dónde es cada uno.
// Eurostat: inmigración y emigración por nacionalidad y edad (migr_imm1ctz, migr_emi1ctz), destino de quien se va (migr_emi3nxt),
// población por nacionalidad y por país de nacimiento (migr_pop1ctz, migr_pop3ctb), asilo (migr_asyappctza, migr_asydcfsta),
// primeros permisos de residencia (migr_resfirst) y nacionalizaciones (migr_acq).
// INE: saldos migratorios por provincia (EMCR, tabla 69764), población por provincia (ECP) y españoles en el extranjero (PERE, 79676).
// Escribe public/migraciones/data/migraciones.json, resumen.migraciones y fuentes/migraciones-log.json.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/migraciones/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
async function get(u, t = 180) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (espana-en-datos; GitHub Actions)' }, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + u.slice(0, 120)); return await r.json() }
    catch (e) { if (i === 2) throw e; await espera(4000 * (i + 1)) }
  }
}
const EST = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
async function est(nombre, code, q) {
  const d = await get(`${EST}${code}?lang=en&geo=ES&${q}`)
  const ids = d.id, cats = ids.map(k => Object.keys(d.dimension[k].category.index)), size = d.size
  const filas = []
  for (const [k, v] of Object.entries(d.value ?? {})) {
    let i = +k; const f = { v }
    for (let j = ids.length - 1; j >= 0; j--) { f[ids[j]] = cats[j][i % size[j]]; i = Math.floor(i / size[j]) }
    filas.push(f)
  }
  log[nombre] = { filas: filas.length, tiempos: [cats[ids.indexOf('time')][0], cats[ids.indexOf('time')].at(-1)] }
  return filas
}
const INE = 'https://servicios.ine.es/wstempus/js/ES'
const tabla = (id, nult) => get(`${INE}/DATOS_TABLA/${id}?nult=${nult}`)
// Solo países (códigos ISO de dos letras) y no los agregados de Eurostat; «ES» (españoles) va aparte.
const esPais = (c) => /^[A-Z]{2}$/.test(c) && !['EU', 'EA'].includes(c)
const años = (filas) => [...new Set(filas.map(f => f.time))].sort()
const serie = (filas, ts, filtro) => { const m = new Map(filas.filter(filtro).map(f => [f.time, f.v])); return ts.map(t => m.get(t) ?? null) }
const datos = { fecha: new Date().toISOString().slice(0, 10) }

// 1) Inmigración y emigración: totales, españoles, países y edades
for (const [clave, code] of [['inm', 'migr_imm1ctz'], ['emi', 'migr_emi1ctz']]) {
  try {
    // Eurostat da dos definiciones de edad (cumplida y alcanzada en el año); para totales y grupos vale la cumplida
    const f = (await est(clave, code, 'unit=NR&sex=T&age=TOTAL&sinceTimePeriod=2008')).filter(x => (x.agedef ?? 'COMPLET') === 'COMPLET')
    const fe = (await est(clave + 'Edad', code, 'unit=NR&citizen=TOTAL&sex=M&sex=F&age=Y_LT5&age=Y5-9&age=Y10-14&age=Y15-19&age=Y20-24&age=Y25-29&age=Y30-34&age=Y35-39&age=Y40-44&age=Y45-49&age=Y50-54&age=Y55-59&age=Y60-64&age=Y65-69&age=Y70-74&age=Y75-79&age=Y80-84&age=Y_GE85&sinceTimePeriod=2020')).filter(x => (x.agedef ?? 'COMPLET') === 'COMPLET')
    const ts = años(f)
    const tot = (c) => serie(f, ts, x => x.citizen === c && x.sex === 'T' && x.age === 'TOTAL')
    datos[clave] = { años: ts, total: tot('TOTAL'), esp: tot('ES') }
    const ult = ts.filter(t => f.some(x => x.time === t && esPais(x.citizen) && x.citizen !== 'ES' && x.age === 'TOTAL' && x.sex === 'T')).at(-1)
    datos[clave].año = ult
    datos[clave].paises = f.filter(x => x.time === ult && esPais(x.citizen) && x.sex === 'T' && x.age === 'TOTAL' && x.v > 0).map(x => ({ id: x.citizen, v: x.v })).sort((a, b) => b.v - a.v)
    const EDADES = ['Y_LT5', 'Y5-9', 'Y10-14', 'Y15-19', 'Y20-24', 'Y25-29', 'Y30-34', 'Y35-39', 'Y40-44', 'Y45-49', 'Y50-54', 'Y55-59', 'Y60-64', 'Y65-69', 'Y70-74', 'Y75-79', 'Y80-84', 'Y_GE85']
    const tUlt = años(fe).at(-1)
    datos[clave].edades = { año: tUlt, grupos: EDADES, M: EDADES.map(a => fe.find(x => x.time === tUlt && x.sex === 'M' && x.age === a)?.v ?? 0), F: EDADES.map(a => fe.find(x => x.time === tUlt && x.sex === 'F' && x.age === a)?.v ?? 0) }
    if (clave === 'inm') {
      // Carrera: las nacionalidades que alguna vez estuvieron entre las 10 primeras, año a año
      const porAño = Object.fromEntries(ts.map(t => [t, f.filter(x => x.time === t && esPais(x.citizen) && x.citizen !== 'ES' && x.sex === 'T' && x.age === 'TOTAL')]))
      const ids = new Set(); for (const t of ts) [...porAño[t]].sort((a, b) => b.v - a.v).slice(0, 10).forEach(x => ids.add(x.citizen))
      datos.carrera = { años: ts, paises: Object.fromEntries([...ids].map(id => [id, ts.map(t => porAño[t].find(x => x.citizen === id)?.v ?? 0)])) }
    }
  } catch (e) { log.avisos.push(`${clave}: ${e.message}`) }
}
// 2) A qué país se van quienes se van (residencia siguiente)
try {
  const f = await est('destino', 'migr_emi3nxt', 'unit=NR&sex=T&age=TOTAL&sinceTimePeriod=2015')
  const ult = años(f).filter(t => f.some(x => x.time === t && esPais(x.partner))).at(-1)
  datos.destino = { año: ult, paises: f.filter(x => x.time === ult && esPais(x.partner) && x.partner !== 'ES' && x.v > 0 && (x.agedef ?? 'COMPLET') === 'COMPLET').map(x => ({ id: x.partner, v: x.v })).sort((a, b) => b.v - a.v) }
} catch (e) { log.avisos.push('destino: ' + e.message) }
// 3) Quién vive aquí: por país de nacimiento y por nacionalidad
try {
  const f = await est('nacim', 'migr_pop3ctb', 'unit=NR&sex=T&age=TOTAL&sinceTimePeriod=1998')
  const ts = años(f), ult = ts.at(-1)
  datos.nacim = { años: ts, total: serie(f, ts, x => x.c_birth === 'TOTAL'), nativos: serie(f, ts, x => x.c_birth === 'NAT'), fuera: serie(f, ts, x => x.c_birth === 'FOR'), año: ult,
    paises: f.filter(x => x.time === ult && esPais(x.c_birth) && x.c_birth !== 'ES' && x.v > 0).map(x => ({ id: x.c_birth, v: x.v })).sort((a, b) => b.v - a.v) }
} catch (e) { log.avisos.push('nacim: ' + e.message) }
try {
  const f = await est('ctz', 'migr_pop1ctz', 'unit=NR&sex=T&age=TOTAL&sinceTimePeriod=1998')
  const ts = años(f), ult = ts.at(-1)
  datos.ctz = { años: ts, total: serie(f, ts, x => x.citizen === 'TOTAL'), esp: serie(f, ts, x => x.citizen === 'NAT'), extr: serie(f, ts, x => x.citizen === 'FOR_STLS'), año: ult,
    paises: f.filter(x => x.time === ult && esPais(x.citizen) && x.citizen !== 'ES' && x.v > 0).map(x => ({ id: x.citizen, v: x.v })).sort((a, b) => b.v - a.v) }
} catch (e) { log.avisos.push('ctz: ' + e.message) }
// 4) Asilo: solicitudes y resoluciones en primera instancia
try {
  const sol = await est('asilo', 'migr_asyappctza', 'unit=PER&sex=T&age=TOTAL&applicant=TOTAL&sinceTimePeriod=2008')
  const dec = await est('decisiones', 'migr_asydcfsta', 'unit=PER&sex=T&age=TOTAL&sinceTimePeriod=2008')
  const ts = años(sol)
  const D = (c, k) => serie(dec, ts, x => x.citizen === c && x.decision === k)
  datos.asilo = { años: ts, sol: serie(sol, ts, x => x.citizen === 'TOTAL'), total: D('TOTAL', 'TOTAL'), pos: D('TOTAL', 'POS'), rfg: D('TOTAL', 'POS_RFG'), sprot: D('TOTAL', 'POS_SPROT'), hum: D('TOTAL', 'POS_HUM'), neg: D('TOTAL', 'NEG') }
  const ult = ts.filter(t => dec.some(x => x.time === t && esPais(x.citizen))).at(-1)
  const d = (c, k) => dec.find(x => x.time === ult && x.citizen === c && x.decision === k)?.v ?? 0
  datos.asilo.año = ult
  datos.asilo.paises = sol.filter(x => x.time === ult && esPais(x.citizen) && x.v > 0).map(x => ({ id: x.citizen, sol: x.v, res: d(x.citizen, 'TOTAL'), pos: d(x.citizen, 'POS'), rfg: d(x.citizen, 'POS_RFG'), sprot: d(x.citizen, 'POS_SPROT'), hum: d(x.citizen, 'POS_HUM') })).sort((a, b) => b.sol - a.sol).slice(0, 25)
} catch (e) { log.avisos.push('asilo: ' + e.message) }
// 5) Primeros permisos de residencia por motivo
try {
  const f = await est('permisos', 'migr_resfirst', 'unit=PER&citizen=TOTAL&duration=TOTAL&sinceTimePeriod=2008')
  const ts = años(f)
  datos.permisos = { años: ts, ...Object.fromEntries(['FAM', 'EDUC', 'EMP', 'OTH', 'TOTAL'].map(r => [r, serie(f, ts, x => x.reason === r)])) }
} catch (e) { log.avisos.push('permisos: ' + e.message) }
// 6) Nacionalizaciones
try {
  const f = (await est('acq', 'migr_acq', 'unit=NR&sex=T&age=TOTAL&sinceTimePeriod=2008')).filter(x => (x.agedef ?? 'COMPLET') === 'COMPLET')
  const ts = años(f), ult = ts.at(-1)
  datos.acq = { años: ts, total: serie(f, ts, x => x.citizen === 'TOTAL'), año: ult, paises: f.filter(x => x.time === ult && esPais(x.citizen) && x.v > 0).map(x => ({ id: x.citizen, v: x.v })).sort((a, b) => b.v - a.v).slice(0, 20) }
} catch (e) { log.avisos.push('acq: ' + e.message) }

// 7) INE: saldos por provincia (con el extranjero e interprovincial) y población de cada provincia
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '')
// Provincias: el nombre del INE («Alicante/Alacant», «Coruña, A») al código de dos cifras, con los nombres de src/provincias.json
const PROVS = JSON.parse(readFileSync(here('../src/provincias.json'), 'utf8')).features.map(f => f.properties)
const codProv = (n) => {
  if (/balears/i.test(n)) return '07'
  const partes = n.replace(/^(.*), (A|As|O|Os|La|Las|Los|El|L')$/, '$2 $1').split('/').map(norm)
  return PROVS.find(p => p.n.replace(/^(.*), (A|As|O|Os|La|Las|Los|El|L')$/, '$2 $1').split('/').map(norm).some(x => partes.includes(x)))?.id ?? null
}
try {
  const d = await tabla(69764, 3)
  const prov = {}, sinCod = new Set()
  let año = null
  for (const s of d) {
    // «<territorio>. Todas las edades. <nacionalidad>. <sexo>. <tipo de saldo>. Dato base.»
    const p = s.Nombre.split('. ').map(x => x.trim()).filter(Boolean)
    if (p[1] !== 'Todas las edades' || p[2] !== 'Total' || p[3] !== 'Total') continue
    const k = /exterior/i.test(p[4]) ? 'ext' : /interior/i.test(p[4]) ? 'int' : /total/i.test(p[4]) ? 'tot' : null
    if (!k || /^total nacional$/i.test(p[0])) continue
    const cod = codProv(p[0]); if (!cod) { sinCod.add(p[0]); continue }
    const x = [...(s.Data ?? [])].filter(v => v.Valor != null).sort((a, b) => b.Anyo - a.Anyo)[0]
    if (!x) continue
    año = Math.max(año ?? 0, x.Anyo)
    ;(prov[cod] ??= {})[k] = Math.round(x.Valor)
  }
  log.provSinCodigo = [...sinCod]
  datos.provincias = { año, v: prov }
} catch (e) { log.avisos.push('provincias: ' + e.message) }
// Población de cada provincia a 1 de enero (Eurostat, NUTS 3) para calcular el saldo por cada mil habitantes.
// Baleares y las dos provincias canarias se suman de sus islas.
const NUTS = { ES111: '15', ES112: '27', ES113: '32', ES114: '36', ES120: '33', ES130: '39', ES211: '01', ES212: '20', ES213: '48', ES220: '31', ES230: '26', ES241: '22', ES242: '44', ES243: '50', ES300: '28',
  ES411: '05', ES412: '09', ES413: '24', ES414: '34', ES415: '37', ES416: '40', ES417: '42', ES418: '47', ES419: '49', ES421: '02', ES422: '13', ES423: '16', ES424: '19', ES425: '45', ES431: '06', ES432: '10',
  ES511: '08', ES512: '17', ES513: '25', ES514: '43', ES521: '03', ES522: '12', ES523: '46', ES531: '07', ES532: '07', ES533: '07', ES611: '04', ES612: '11', ES613: '14', ES614: '18', ES615: '21', ES616: '23', ES617: '29', ES618: '41',
  ES620: '30', ES630: '51', ES640: '52', ES703: '38', ES704: '35', ES705: '35', ES706: '38', ES707: '38', ES708: '35', ES709: '38' }
try {
  const d = await get(`${EST}demo_r_pjanaggr3?lang=en&sex=T&age=TOTAL&unit=NR&lastTimePeriod=1&${Object.keys(NUTS).map(g => 'geo=' + g).join('&')}`)
  const geos = Object.keys(d.dimension.geo.category.index), pob = {}
  for (const [k, v] of Object.entries(d.value)) { const g = geos[+k % geos.length]; pob[NUTS[g]] = (pob[NUTS[g]] ?? 0) + v }
  datos.pobProv = { año: Object.keys(d.dimension.time.category.index)[0], v: pob }
  log.pobProv = Object.keys(pob).length
} catch (e) { log.avisos.push('pobProv: ' + e.message) }
// 8) Españoles en el extranjero (PERE): por país de residencia, último año y serie del total
try {
  const d = await tabla(79676, 12)
  log.pereNombres = d.slice(0, 12).map(s => s.Nombre)
  const nombres = new Intl.DisplayNames(['es'], { type: 'region' })
  const iso = new Map()
  for (const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') { try { const n = nombres.of(a + b); if (n && n !== a + b && !iso.has(norm(n))) iso.set(norm(n), a + b) } catch {} }
  const ALIAS = { estadosunidosdeamerica: 'US', reinounido: 'GB', paisesbajos: 'NL', rusia: 'RU', federacionrusa: 'RU', republicadominicana: 'DO', republicacheca: 'CZ', chequia: 'CZ', corea: 'KR', republicadecorea: 'KR', venezuela: 'VE', bolivia: 'BO', emiratosarabesunidos: 'AE', china: 'CN', suiza: 'CH', andorra: 'AD', mexico: 'MX', brasil: 'BR', peru: 'PE', marruecos: 'MA', turquia: 'TR', irlanda: 'IE', belarus: 'BY', republicaeslovaca: 'SK', santasede: 'VA', botswana: 'BW', comores: 'KM', costademarfil: 'CI', djibouti: 'DJ', guineabissau: 'GW', lesotho: 'LS', malawi: 'MW', swazilandia: 'SZ', zimbabwe: 'ZW', bahrein: 'BH', bangladesh: 'BD', bhutan: 'BT', iraq: 'IQ', kazajstan: 'KZ', myanmar: 'MM', palestina: 'PS', qatar: 'QA', fiji: 'FJ', timororiental: 'TL' }
  const isoDe = (n) => ALIAS[norm(n)] ?? iso.get(norm(n)) ?? null
  const porPais = {}, total = {}, sinCodigo = new Set()
  for (const s of d) {
    // «[n.] <PAÍS o CONTINENTE>. Ambos sexos. Dato base. Total lugar de nacimiento. Población española residente en el extranjero.»
    const p = s.Nombre.split('. ').map(x => x.trim()).filter(Boolean).filter(x => !/^\d+$/.test(x))
    if (p[1] !== 'Ambos sexos' || !p.includes('Total lugar de nacimiento')) continue
    const lugar = p[0], vals = (s.Data ?? []).filter(v => v.Valor != null)
    if (/^TOTAL PA[IÍ]SES/i.test(lugar)) { for (const v of vals) total[v.Anyo] = v.Valor; continue }
    if (lugar === lugar.toUpperCase()) continue // continentes y agregados, en mayúsculas
    const c = isoDe(lugar.replace(/^\d+\.\s*/, ''))
    if (!c) { sinCodigo.add(lugar); continue }
    const x = [...vals].sort((a, b) => b.Anyo - a.Anyo)[0]
    if (x) porPais[c] = { v: x.Valor, a: x.Anyo }
  }
  const año = Math.max(...Object.values(porPais).map(x => x.a))
  const ts = Object.keys(total).map(Number).sort()
  datos.pere = { año, años: ts, total: ts.map(t => total[t]), paises: Object.entries(porPais).filter(([, x]) => x.a === año).map(([id, x]) => ({ id, v: x.v })).sort((a, b) => b.v - a.v) }
  log.pereSinCodigo = [...sinCodigo].slice(0, 40)
} catch (e) { log.avisos.push('pere: ' + e.message) }

writeFileSync(here('../public/migraciones/data/migraciones.json'), JSON.stringify(datos))
// Resumen para la portada
try {
  const R = here('../src/resumen.json'), r = JSON.parse(readFileSync(R, 'utf8'))
  const i = datos.inm, e = datos.emi, n = datos.nacim
  const k = i.total.length - 1
  r.migraciones = { año: i.años[k], inm: i.total[k], emi: e?.total[e.años.indexOf(i.años[k])] ?? null, serieInm: i.total.slice(-12), serieEmi: e ? e.total.slice(-12) : [], fueraPct: n ? Math.round(n.fuera.at(-1) / n.total.at(-1) * 1000) / 10 : null, fueraAño: n?.año ?? null }
  writeFileSync(R, JSON.stringify(r, null, 2) + '\n'); log.resumen = r.migraciones
} catch (e) { log.avisos.push('resumen: ' + e.message) }
writeFileSync(here('../fuentes/migraciones-log.json'), JSON.stringify(log, null, 1))
console.log('ok', Object.keys(datos), log.avisos)
