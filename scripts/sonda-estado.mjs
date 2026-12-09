// Sonda para Presupuestos del Estado (IGAE) y fondos del Mecanismo de Recuperación (Eurostat gov_rrf y el
// Scoreboard de la Comisión). Solo con [sonda]. Apunta enlaces, estado y, de los Excel de la IGAE, las hojas y las
// primeras filas. Escribe fuentes/sonda-estado.json.
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import XLSX from 'xlsx'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const IGAE = 'https://www.igae.pap.hacienda.gob.es/sitios/igae/es-ES/Contabilidad/ContabilidadPublica/CPE/EjecucionPresupuestaria/Paginas/'
const PAGINAS = {
  extracto: IGAE + 'imextractoejecucion.aspx',
  ejecucion: IGAE + 'imejecucionpresupuesto.aspx',
  avance: IGAE + 'imavancecomentado.aspx',
  scoreboard: 'https://ec.europa.eu/economy_finance/recovery-and-resilience-scoreboard/country_overview.html?lang=en',
  scoreboardPagos: 'https://ec.europa.eu/economy_finance/recovery-and-resilience-scoreboard/disbursements.html?lang=en',
  sepg: 'https://www.sepg.pap.hacienda.gob.es/sitios/sepg/es-ES/Presupuestos/PGE/Paginas/PGE.aspx',
}
const out = { fecha: new Date().toISOString(), paginas: {}, excel: {}, eurostat: {}, scoreboardAssets: {} }
const get = async (u, ms = 60000) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(ms) }); return { r, buf: Buffer.from(await r.arrayBuffer()) } }
const abs = (h, base) => { try { return new URL(h.replace(/&amp;/g, '&'), base).href } catch { return null } }

for (const [k, u] of Object.entries(PAGINAS)) {
  try {
    const { r, buf } = await get(u), html = buf.toString('utf8')
    const links = [...new Set([...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => abs(m[1], u)).filter(Boolean))]
    out.paginas[k] = {
      url: u, estado: r.status, bytes: buf.length,
      ficheros: links.filter(l => /\.(xlsx?|csv|zip|json|pdf)(\?|$)/i.test(l)).slice(0, 80),
      datos: links.filter(l => /(assets|data|json|csv|api)/i.test(l) && !/\.(css|png|svg|jpg|ico|woff2?)(\?|$)/i.test(l)).slice(0, 60),
      titulo: html.match(/<title>([^<]*)/)?.[1]?.trim(),
    }
  } catch (e) { out.paginas[k] = { url: u, error: String(e.message ?? e) } }
}

// los Excel de la IGAE que se encuentren: hojas y primeras filas
const xls = [...new Set(['extracto', 'ejecucion', 'avance'].flatMap(k => out.paginas[k]?.ficheros ?? []).filter(l => /\.xlsx?(\?|$)/i.test(l)))]
out.excelEncontrados = xls
for (const u of xls.slice(0, 4)) {
  try {
    const { r, buf } = await get(u, 120000)
    const wb = XLSX.read(buf, { type: 'buffer' })
    out.excel[u] = { estado: r.status, bytes: buf.length, hojas: wb.SheetNames.slice(0, 80), muestra: {} }
    for (const h of wb.SheetNames.filter(n => /mrr|recup|secci|pol|cap|gtos|resumen|00[1-6]/i.test(n)).slice(0, 8).concat(wb.SheetNames.slice(0, 2))) {
      const filas = XLSX.utils.sheet_to_json(wb.Sheets[h], { header: 1, raw: true, blankrows: false }).slice(0, 40).map(f => f.slice(0, 10))
      out.excel[u].muestra[h] = filas
    }
  } catch (e) { out.excel[u] = { error: String(e.message ?? e) } }
}

// Eurostat: uso de los fondos del Mecanismo (gov_rrf) para España
try {
  const u = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_rrf?geo=ES'
  const { r, buf } = await get(u, 120000), j = JSON.parse(buf.toString('utf8'))
  out.eurostat = { estado: r.status, label: j.label, updated: j.updated, valores: Object.keys(j.value ?? {}).length, dims: Object.fromEntries(j.id.map(d => [d, Object.entries(j.dimension[d].category.label).slice(0, 60)])) }
} catch (e) { out.eurostat = { error: String(e.message ?? e) } }

// el Scoreboard carga sus datos con JavaScript: se buscan JSON/CSV en sus scripts
for (const k of ['scoreboard', 'scoreboardPagos']) {
  for (const js of (out.paginas[k]?.datos ?? []).concat(out.paginas[k]?.ficheros ?? []).filter(l => /\.js(\?|$)/i.test(l) || /\.(json|csv)(\?|$)/i.test(l)).slice(0, 12)) {
    try {
      const { r, buf } = await get(js), txt = buf.toString('utf8')
      out.scoreboardAssets[js] = { estado: r.status, bytes: buf.length, rutas: [...new Set([...txt.matchAll(/["']([^"']+\.(?:json|csv|xlsx))["']/g)].map(m => m[1]))].slice(0, 40), muestra: /\.(json|csv)/.test(js) ? txt.slice(0, 1500) : undefined }
    } catch (e) { out.scoreboardAssets[js] = { error: String(e.message ?? e) } }
  }
}

mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/sonda-estado.json'), JSON.stringify(out, null, 1))
console.log('Sonda Estado y MRR:', Object.entries(out.paginas).map(([k, v]) => `${k} ${v.estado ?? v.error} (${v.ficheros?.length ?? 0} ficheros)`).join(' · '), '· Excel', xls.length, '· gov_rrf', out.eurostat.valores ?? out.eurostat.error)
