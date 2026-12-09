// Presupuesto del Estado y fondos del Mecanismo de Recuperación y Resiliencia (MRR).
// IGAE (Ministerio de Hacienda), ejecución mensual del presupuesto de la Administración General del Estado:
//  · «Extracto» de cada mes (GTOS 001 secciones, GTOS 004 capítulos, con el mismo periodo del año anterior)
//  · «Mensual» del último mes (GTOS 016 áreas y políticas de gasto; MRR00 y MRR01, el MRR por ministerios y capítulos)
//  · «Mensual» de diciembre de cada año desde 2021 (MRR del año entero)
// Eurostat: gov_rrf_fa (fondos del MRR recibidos) y gov_rrf_use (en qué se usan), para España y la UE.
// Escribe public/presupuestos/data/estado.json (miles de euros salvo Eurostat, en millones) y fuentes/estado-log.json.
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import XLSX from 'xlsx'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const IGAE = 'https://www.igae.pap.hacienda.gob.es/sitios/igae/es-ES/Contabilidad/ContabilidadPublica/CPE/EjecucionPresupuestaria/'
const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE']
const log = { fecha: new Date().toISOString(), ficheros: {}, avisos: [] }

const get = async (u, ms = 180000) => {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(ms) }); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()) }
    catch (e) { if (i === 2) throw e; await new Promise(s => setTimeout(s, 5000 * (i + 1))) }
  }
}
const libro = async (nombre) => {
  const buf = await get(IGAE + 'Documents/' + encodeURIComponent(nombre)).catch(e => { log.ficheros[nombre] = String(e.message); return null })
  if (!buf) { log.ficheros[nombre] ??= 'no está'; return null }
  const wb = XLSX.read(buf, { type: 'buffer' }); log.ficheros[nombre] = `${wb.SheetNames.length} hojas`; return wb
}
const filas = (wb, re) => { const h = wb?.SheetNames.find(n => re.test(n)); return h ? XLSX.utils.sheet_to_json(wb.Sheets[h], { header: 1, raw: true, blankrows: false }) : null }
const num = (x) => typeof x === 'number' ? x : x == null || /^\s*-?\s*$/.test(String(x)) ? 0 : Number(String(x).replace(/\./g, '').replace(',', '.')) || 0
const txt = (x) => String(x ?? '').replace(/\s+/g, ' ').trim()
const esNum = (x) => typeof x === 'number' || /^\s*-\s*$/.test(String(x ?? ''))

// ── qué meses hay: la página del extracto enlaza los Excel de cada mes del año en curso
const pagina = async (p) => (await get(IGAE + 'Paginas/' + p))?.toString('utf8') ?? ''
const html = await pagina('imextractoejecucion.aspx') + await pagina('imejecucionpresupuesto.aspx')
const disponibles = [...html.matchAll(/EXTRACTO%20([A-Z]+)%20(\d{4})%20%28EXCEL%29\.xlsx/g)].map(m => [Number(m[2]), MESES.indexOf(m[1]) + 1]).filter(([, m]) => m > 0)
if (!disponibles.length) throw new Error('No se encuentran los extractos de la IGAE')
const [AÑO, MES] = disponibles.sort((a, b) => b[0] - a[0] || b[1] - a[1])[0]
log.ultimo = `${MESES[MES - 1]} ${AÑO}`

// ── extracto de cada mes del año: ritmo de ejecución frente al año anterior (operaciones no financieras)
const ritmo = []
let ext = null
for (let m = 1; m <= MES; m++) {
  const wb = await libro(`EXTRACTO ${MESES[m - 1]} ${AÑO} (EXCEL).xlsx`)
  const cap = filas(wb, /^GTOS\s*004$/)
  const nf = cap?.find(f => /TOTAL OPERACIONES NO FINANCIERAS/i.test(txt(f[0])))
  if (nf) ritmo.push([m, num(nf[1]), num(nf[3]), num(nf[5]), num(nf[7])]) // créditos y obligaciones, este año y el anterior
  if (m === MES) ext = wb
}

// secciones (ministerios y demás) y capítulos del último mes, con el mismo periodo del año anterior
const secciones = (filas(ext, /^GTOS\s*001$/) ?? []).filter(f => txt(f[0]) && esNum(f[1]) && !/TOTAL|^T\s*O\s*T\s*A\s*L/i.test(txt(f[0])))
  .map(f => [txt(f[0]), num(f[1]), num(f[2]), num(f[3]), num(f[4]), num(f[5]), num(f[7])]) // nombre, créditos, comprometido, obligaciones, pagos, créditos y obligaciones del año anterior
const capitulos = (filas(ext, /^GTOS\s*004$/) ?? []).filter(f => /^\d\.\s/.test(txt(f[0])))
  .map(f => [txt(f[0]).replace(/^\d\.\s*/, ''), num(f[1]), num(f[3]), num(f[5]), num(f[7])])

// ── libro mensual: políticas de gasto y MRR
const men = await libro(`MENSUAL ${MESES[MES - 1]} ${AÑO}.xlsx`)
const politicas = []
let area = null
for (const f of filas(men, /^GTOS\s*016$/) ?? []) {
  const raw = String(f[0] ?? ''), t = txt(raw)
  const m = t.match(/^(\d)\.\s*(.+)$/)
  if (!m || !esNum(f[1])) continue
  if (!/^\s/.test(raw)) { area = { id: m[1], n: m[2] }; continue }
  politicas.push([area.id + m[1], area.n, m[2], num(f[1]), num(f[2]), num(f[3])]) // código, área, política, créditos, obligaciones, pagos
}

// MRR: tabla por secciones o capítulos. Columnas: iniciales, adaptación del acuerdo de prórroga, modificaciones,
// total, autorizaciones, comprometido, obligaciones, pagos. Se leen por la cabecera para no depender del orden.
const mrr = (wb, re, año) => {
  const a = filas(wb, re); if (!a) return null
  const cab = a.slice(0, 5).map(f => f.map(txt))
  const col = (r) => { for (const f of cab) { const i = f.findIndex(c => r.test(c)); if (i > 0) return i } return -1 }
  const c = { ini: col(/INICIALES/i), adap: col(/ADAPTACI|PR[ÓO]RROGA/i), mod: col(/MODIFICACIONES/i), tot: col(/^TOTAL/i), comp: col(/COMPROMETID/i), orn: col(/OBLIGACIONES/i), pag: col(/PAGOS/i) }
  if (c.tot < 0 || c.orn < 0) { log.avisos.push(`MRR ${año}: cabecera no reconocida ${JSON.stringify(cab)}`); return null }
  const prorroga = cab.flat().some(x => /PR[ÓO]RROGA/i.test(x))
  const v = (f, k) => c[k] > 0 ? num(f[c[k]]) : 0
  const filasDatos = a.slice(3).filter(f => esNum(f[c.tot]) && (txt(f[0]) || num(f[c.tot])))
  const total = filasDatos.find(f => !txt(f[0]) || /^T\s*O\s*T\s*A\s*L/i.test(txt(f[0]))) ?? null
  const lineas = filasDatos.filter(f => txt(f[0]) && !/TOTAL/i.test(txt(f[0])) && f !== total)
    .map(f => [txt(f[0]).replace(/^\d\.\s*/, ''), v(f, 'ini'), v(f, 'adap'), v(f, 'mod'), v(f, 'tot'), v(f, 'comp'), v(f, 'orn'), v(f, 'pag')])
  const t = total ? [v(total, 'ini'), v(total, 'adap'), v(total, 'mod'), v(total, 'tot'), v(total, 'comp'), v(total, 'orn'), v(total, 'pag')]
    : [1, 2, 3, 4, 5, 6, 7].map(j => lineas.reduce((s, l) => s + l[j], 0))
  return { año, prorroga, lineas, total: t }
}
const mrrActual = { secciones: mrr(men, /^MRR\s*0?0\b/, AÑO), capitulos: mrr(men, /^MRR\s*0?1\b/, AÑO) }

// MRR de cada año entero (diciembre) desde 2021, y capítulos para ver si va a inversiones, a transferencias o a préstamos
const mrrAños = []
for (let a = 2021; a < AÑO; a++) {
  const wb = await libro(`MENSUAL DICIEMBRE ${a}.xlsx`)
  const s = mrr(wb, /^MRR\s*0?0\b/, a), c = mrr(wb, /^MRR\s*0?1\b/, a)
  if (s || c) mrrAños.push({ año: a, total: (s ?? c).total, secciones: s?.lineas ?? [], capitulos: c?.lineas ?? [] })
}
if (mrrActual.secciones || mrrActual.capitulos) mrrAños.push({ año: AÑO, hasta: MES, total: (mrrActual.secciones ?? mrrActual.capitulos).total, secciones: mrrActual.secciones?.lineas ?? [], capitulos: mrrActual.capitulos?.lineas ?? [] })

// ── Eurostat: fondos del MRR recibidos y usados (contabilidad nacional), España y países de la UE
const ES = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
const _UE = ['ES', 'IT', 'FR', 'DE', 'PL', 'PT', 'GR', 'RO', 'HU', 'CZ', 'SK', 'HR', 'BG', 'SI', 'LT', 'LV', 'EE', 'AT', 'BE', 'NL', 'IE', 'FI', 'SE', 'DK', 'LU', 'MT', 'CY', 'EU27_2020']
const eurostat = {}
for (const ds of ['gov_rrf_fa', 'gov_rrf_use']) {
  try {
    const buf = await get(ES + ds) // pocas series: se baja entero
    const j = JSON.parse(buf.toString('utf8'))
    if (!j.id) throw new Error(j.error?.[0]?.label ?? 'sin datos')
    const dims = j.id, size = j.size, cats = dims.map(d => Object.keys(j.dimension[d].category.index).sort((a, b) => j.dimension[d].category.index[a] - j.dimension[d].category.index[b]))
    const labels = Object.fromEntries(dims.map(d => [d, j.dimension[d].category.label]))
    // series: clave con todas las dimensiones salvo el tiempo → { año: valor }
    const ti = dims.indexOf('time'), series = {}
    for (const [k, v] of Object.entries(j.value)) {
      let r = Number(k); const idx = []
      for (let d = dims.length - 1; d >= 0; d--) { idx[d] = r % size[d]; r = Math.floor(r / size[d]) }
      const clave = dims.map((d, i) => i === ti || size[i] === 1 ? null : cats[i][idx[i]]).filter(Boolean).join('|')
      ;(series[clave] ??= {})[cats[ti][idx[ti]]] = v
    }
    eurostat[ds] = { actualizado: j.updated, dims: dims.filter((d, i) => i !== ti && size[i] > 1), etiquetas: Object.fromEntries(Object.entries(labels).filter(([d]) => d !== 'time' && d !== 'freq')), series }
    log[ds] = { dims: Object.fromEntries(dims.map((d, i) => [d, cats[i].slice(0, 50)])), series: Object.keys(series).length }
  } catch (e) { log[ds] = String(e.message ?? e); log.avisos.push(`${ds}: ${e.message}`) }
}

const out = { fecha: new Date().toISOString().slice(0, 10), año: AÑO, mes: MES, prorroga: mrrActual.secciones?.prorroga ?? null, ritmo, secciones, capitulos, politicas, mrr: mrrAños, eurostat }
mkdirSync(here('../public/presupuestos/data'), { recursive: true })
writeFileSync(here('../public/presupuestos/data/estado.json'), JSON.stringify(out))
writeFileSync(here('../fuentes/estado-log.json'), JSON.stringify(log, null, 1))
const t = mrrAños.at(-1)?.total
console.log(`Estado: ${MESES[MES - 1]} ${AÑO} · ${secciones.length} secciones · ${politicas.length} políticas · ritmo ${ritmo.length} meses · MRR ${mrrAños.map(m => m.año).join(',')}${t ? ` (último: créditos ${Math.round(t[3] / 1000)} M€, obligaciones ${Math.round(t[5] / 1000)} M€)` : ''} · Eurostat ${Object.keys(eurostat).join(',') || 'nada'}${log.avisos.length ? ' · avisos: ' + log.avisos.join(' | ') : ''}`)
