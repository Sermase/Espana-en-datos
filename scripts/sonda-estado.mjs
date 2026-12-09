// Sonda (2.ª) para Presupuestos del Estado y Mecanismo de Recuperación: hojas del libro mensual de la IGAE
// (busca políticas de gasto y MRR) y la respuesta de Eurostat gov_rrf. Solo con [sonda]. Escribe fuentes/sonda-estado2.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import XLSX from 'xlsx'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const D = 'https://www.igae.pap.hacienda.gob.es/sitios/igae/es-ES/Contabilidad/ContabilidadPublica/CPE/EjecucionPresupuestaria/Documents/'
const out = { fecha: new Date().toISOString(), libros: {}, eurostat: {} }
const get = async (u, ms = 180000) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(ms) }); return { r, buf: Buffer.from(await r.arrayBuffer()) } }
for (const f of ['MENSUAL OCTUBRE 2026.xlsx', 'MENSUAL OCTUBRE 2026 ANEXO I.xlsx', 'MENSUAL OCTUBRE 2026 ANEXO II.xlsx', 'MENSUAL DICIEMBRE 2025.xlsx', 'EXTRACTO DICIEMBRE 2025 (EXCEL).xlsx']) {
  try {
    const { r, buf } = await get(D + encodeURIComponent(f))
    if (!r.ok) { out.libros[f] = { estado: r.status }; continue }
    const wb = XLSX.read(buf, { type: 'buffer' })
    const titulos = {}
    for (const h of wb.SheetNames) { const a = XLSX.utils.sheet_to_json(wb.Sheets[h], { header: 1, raw: true, blankrows: false }); titulos[h] = String(a.slice(0, 4).flat().filter(Boolean).join(' | ')).replace(/\s+/g, ' ').slice(0, 160) + ` [${a.length} filas]` }
    const muestra = {}
    for (const h of wb.SheetNames.filter(h => /recup|mrr|resil|pol[ií]t|área|area|programa/i.test(titulos[h] + h)).slice(0, 10)) {
      muestra[h] = XLSX.utils.sheet_to_json(wb.Sheets[h], { header: 1, raw: true, blankrows: false }).slice(0, 60).map(f => f.slice(0, 12))
    }
    out.libros[f] = { estado: r.status, bytes: buf.length, hojas: titulos, muestra }
  } catch (e) { out.libros[f] = { error: String(e.message ?? e) } }
}
for (const q of ['gov_rrf?geo=ES', 'gov_rrf?geo=ES&unit=MIO_EUR', 'gov_rrf']) {
  try {
    const { r, buf } = await get('https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/' + q), txt = buf.toString('utf8')
    let j = null; try { j = JSON.parse(txt) } catch {}
    out.eurostat[q] = j?.id ? { estado: r.status, label: j.label, updated: j.updated, valores: Object.keys(j.value ?? {}).length, dims: Object.fromEntries(j.id.map(d => [d, Object.entries(j.dimension[d].category.label).slice(0, 80)])) } : { estado: r.status, cuerpo: txt.slice(0, 800) }
    if (j?.id) break
  } catch (e) { out.eurostat[q] = { error: String(e.message ?? e) } }
}
writeFileSync(here('../fuentes/sonda-estado2.json'), JSON.stringify(out, null, 1))
console.log('Sonda 2:', Object.entries(out.libros).map(([k, v]) => `${k}: ${v.estado ?? v.error} ${Object.keys(v.hojas ?? {}).length} hojas`).join(' · '))
