// Tecnología: uso de internet por edad, lo que hacemos en internet, compras online, competencias digitales,
// hogares conectados y empresas que usan inteligencia artificial, España frente a Europa.
// Eurostat (encuesta de uso de TIC en hogares y en empresas): isoc_ci_ifp_iu, isoc_ci_ac_i, isoc_ec_ib20,
// isoc_sk_dskl_i21, isoc_ci_in_h, isoc_eb_ai, isoc_ec_esels.
// Escribe public/digital/data/digital.json, resumen.digital y fuentes/digital-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/digital/data'), { recursive: true })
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
  log[nombre] = { filas: filas.length, dims: Object.fromEntries(ids.filter(k => k !== 'time' && k !== 'geo').map(k => [k, cats[ids.indexOf(k)].slice(0, 60)])) }
  return { filas, etiquetas }
}
const r1 = (v) => v == null ? null : Math.round(v * 10) / 10
const añosDe = (filas) => [...new Set(filas.map(f => f.time))].sort()
const serie = (filas, años) => años.map(a => r1(filas.find(x => x.time === a)?.v ?? null))
const datos = { fecha: new Date().toISOString().slice(0, 10) }
const PAIS = { EU27_2020: 'UE', BE: 'Bélgica', BG: 'Bulgaria', CZ: 'Chequia', DK: 'Dinamarca', DE: 'Alemania', EE: 'Estonia', IE: 'Irlanda', EL: 'Grecia', ES: 'España', FR: 'Francia', HR: 'Croacia', IT: 'Italia', CY: 'Chipre', LV: 'Letonia', LT: 'Lituania', LU: 'Luxemburgo', HU: 'Hungría', MT: 'Malta', NL: 'Países Bajos', AT: 'Austria', PL: 'Polonia', PT: 'Portugal', RO: 'Rumanía', SI: 'Eslovenia', SK: 'Eslovaquia', FI: 'Finlandia', SE: 'Suecia', NO: 'Noruega' }
const EDAD = { Y16_24: '16-24', Y25_34: '25-34', Y35_44: '35-44', Y45_54: '45-54', Y55_64: '55-64', Y65_74: '65-74' }

/** Indicador de personas: por edad (España), España y UE en el tiempo, y los países en el último año */
async function personas(nombre, code, indic, unit = 'PC_IND') {
  const { filas } = await est(nombre, code, `indic_is=${indic}&unit=${unit}`)
  const tot = filas.filter(f => f.ind_type === 'IND_TOTAL')
  const años = añosDe(tot.filter(f => f.geo === 'ES'))
  const k = años.length - 1, ult = años[k]
  const paises = Object.entries(PAIS).map(([g, n]) => ({ g, n, v: r1(tot.find(f => f.geo === g && f.time === ult)?.v ?? null) })).filter(x => x.v != null)
  return { años, es: serie(tot.filter(f => f.geo === 'ES'), años), ue: serie(tot.filter(f => f.geo === 'EU27_2020'), años), edad: Object.fromEntries(Object.entries(EDAD).map(([c, n]) => [n, serie(filas.filter(f => f.geo === 'ES' && f.ind_type === c), años)])), paises }
}

// 1) Quién usa internet (en los últimos tres meses) y quién no lo ha usado nunca
for (const c of ['I_IU3', 'I_ILT3', 'I_IUSE', 'I_ILT12']) {
  try { const x = await personas('uso_' + c, 'isoc_ci_ifp_iu', c); if (x.años.length) { datos.uso = x; log.usoIndic = c; break } } catch (e) { log.avisos.push('uso ' + c + ': ' + e.message) }
  await espera(600)
}
await espera(800)
try { datos.nunca = await personas('nunca', 'isoc_ci_ifp_iu', 'I_IUX') } catch (e) { log.avisos.push('nunca: ' + e.message) }
await espera(800)

// 2) Qué hacemos en internet: cada actividad por edad, último año
const ACT = { I_IUEM: 'Correo electrónico', I_IUSNET: 'Redes sociales', I_IUPH1: 'Llamadas o videollamadas', I_IUIF: 'Buscar información', I_IUNW1: 'Leer noticias', I_IUBK: 'Banca por internet', I_IUMUSS: 'Escuchar música', I_IUVOD: 'Ver series o películas', I_IUSELL: 'Vender', I_IUHLTH: 'Información de salud', I_IUOLC: 'Cursos online', I_IUGM: 'Jugar o descargar juegos', I_IUVOTE: 'Opinar sobre temas sociales', I_IUCHAT: 'Mensajería instantánea' }
try {
  const { filas } = await est('actividades', 'isoc_ci_ac_i', `geo=ES&geo=EU27_2020&unit=PC_IND&${Object.keys(ACT).map(a => 'indic_is=' + a).join('&')}`)
  const ult = {}
  for (const a of Object.keys(ACT)) { const f = filas.filter(x => x.indic_is === a && x.geo === 'ES' && x.ind_type === 'IND_TOTAL' && x.v != null); if (f.length) ult[a] = añosDe(f).at(-1) }
  datos.actividades = Object.entries(ACT).filter(([a]) => ult[a]).map(([a, n]) => {
    const y = ult[a], g = (geo, t) => r1(filas.find(x => x.indic_is === a && x.geo === geo && x.ind_type === t && x.time === y)?.v ?? null)
    return { id: a, n, año: y, es: g('ES', 'IND_TOTAL'), ue: g('EU27_2020', 'IND_TOTAL'), edad: Object.fromEntries(Object.entries(EDAD).map(([c, e]) => [e, g('ES', c)])) }
  }).filter(x => x.es != null)
} catch (e) { log.avisos.push('actividades: ' + e.message) }
await espera(800)

// 3) Compras por internet (en los últimos doce meses)
try { datos.compras = await personas('compras', 'isoc_ec_ib20', 'I_BLT12') } catch (e) { log.avisos.push('compras: ' + e.message) }
await espera(800)

// 4) Competencias digitales al menos básicas (nueva serie desde 2021)
try { datos.competencias = await personas('competencias', 'isoc_sk_dskl_i21', 'I_DSK2_BAB') } catch (e) { log.avisos.push('competencias: ' + e.message) }
await espera(800)

// 5) Hogares con acceso a internet
try {
  const { filas: todas } = await est('hogares', 'isoc_ci_in_h', 'indic_is=H_IACC&unit=PC_HH')
  const filas = todas.filter(f => !f.hhtyp || f.hhtyp === 'TOTAL')
  const años = añosDe(filas.filter(f => f.geo === 'ES'))
  datos.hogares = { años, es: serie(filas.filter(f => f.geo === 'ES'), años), ue: serie(filas.filter(f => f.geo === 'EU27_2020'), años) }
} catch (e) { log.avisos.push('hogares: ' + e.message) }
await espera(800)

// 6) Empresas que usan inteligencia artificial (10 o más empleados) y que venden por internet
async function empresas(nombre, code, indics) {
  const { filas } = await est(nombre, code, `unit=PC_ENT&${indics.map(i => 'indic_is=' + i).join('&')}`)
  const tam = log[nombre].dims.size_emp ?? []
  const T = tam.includes('GE10') ? 'GE10' : tam[0]
  const ind = indics.find(i => filas.some(f => f.indic_is === i && f.geo === 'ES')) ?? indics[0]
  const nace = log[nombre].dims.nace_r2 ?? []
  const N = ['C10-S951_X_K', 'C10-N_X_K', 'TOTAL'].find(x => nace.includes(x)) ?? nace[0]
  const f = filas.filter(x => x.indic_is === ind && (!T || x.size_emp === T) && (!N || x.nace_r2 === N))
  const años = añosDe(f.filter(x => x.geo === 'ES')), ult = años.at(-1)
  // por tamaño, en España, el último año
  const porTam = Object.fromEntries(['S_GE10_LT50', 'M_GE50_LT250', 'L_GE250', 'GE10_LT50', 'GE50_LT250', 'GE250'].filter(t => tam.includes(t)).map(t => [t.replace(/^[SML]_/, ''), r1(filas.find(x => x.indic_is === ind && x.size_emp === t && (!N || x.nace_r2 === N) && x.geo === 'ES' && x.time === ult)?.v ?? null)]))
  return { indic: ind, años, es: serie(f.filter(x => x.geo === 'ES'), años), ue: serie(f.filter(x => x.geo === 'EU27_2020'), años), paises: Object.entries(PAIS).map(([g, n]) => ({ g, n, v: r1(f.find(x => x.geo === g && x.time === ult)?.v ?? null) })).filter(x => x.v != null), porTam }
}
try { datos.ia = await empresas('ia', 'isoc_eb_ai', ['E_AI_TANY', 'E_AI_TX', 'E_AI_T']) } catch (e) { log.avisos.push('ia: ' + e.message) }
await espera(800)
try { datos.venden = await empresas('venden', 'isoc_ec_esels', ['E_ESELL', 'E_AESELL']) } catch (e) { log.avisos.push('venden: ' + e.message) }

writeFileSync(here('../public/digital/data/digital.json'), JSON.stringify(datos))
const ult = (s) => { if (!s) return [null, null]; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]]; return [null, null] }
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const [i, uso] = ult(datos.uso?.es), [j, ia] = ult(datos.ia?.es)
  r.digital = { uso, usoAño: i != null ? datos.uso.años[i] : null, ia, iaAño: j != null ? datos.ia.años[j] : null, edad: datos.uso ? Object.fromEntries(Object.entries(datos.uso.edad).map(([e, s]) => [e, ult(s)[1]])) : null }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/digital-log.json'), JSON.stringify(log, null, 1))
console.log('digital', Object.keys(datos), log.avisos)
