// Sonda de Migraciones: tablas del INE (EMCR, ECP, PERE) y conjuntos de Eurostat. Escribe fuentes/sonda-migraciones.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const INE = 'https://servicios.ine.es/wstempus/js/ES'
const get = async (u, t = 90) => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (espana-en-datos; sonda)' }, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r }
const out = { ine: {}, muestras: {}, eurostat: {} }
try {
  const ops = await (await get(`${INE}/OPERACIONES_DISPONIBLES`)).json()
  for (const o of ops.filter(o => /migraci|cambios de residencia|continua de poblaci|residentes en el extranjero|padr[oó]n|variaciones residenciales/i.test(o.Nombre))) {
    try { const ts = await (await get(`${INE}/TABLAS_OPERACION/${o.Id}`, 60)).json(); out.ine[`${o.Id} ${o.Codigo} ${o.Nombre}`] = ts.slice(0, 120).map(t => [t.Id, t.Nombre, String(t.FechaRef_fin ?? t.Ultima_Modificacion ?? '').slice(0, 10)]) } catch (e) { out.ine[o.Nombre] = String(e.message) }
  }
} catch (e) { out.ine = String(e.message) }
// Muestra de nombres de series de las tablas con pinta útil
const ids = Object.values(out.ine).flat().filter(t => Array.isArray(t) && /pa[ií]s|nacionalidad|provincia|saldo|continente|nacimiento/i.test(t[1])).slice(0, 30).map(t => t[0])
for (const id of ids) { try { const d = await (await get(`${INE}/DATOS_TABLA/${id}?nult=1`, 90)).json(); out.muestras[id] = { n: d.length, s: d.slice(0, 8).map(s => `${s.Nombre} = ${s.Data?.[0]?.Valor} (${s.Data?.[0]?.Anyo} ${s.Data?.[0]?.FK_Periodo})`) } } catch (e) { out.muestras[id] = String(e.message) } }
for (const c of ['migr_imm1ctz', 'migr_emi1ctz', 'migr_imm5prv', 'migr_asyappctza', 'migr_asyappctzm', 'migr_asydcfsta', 'migr_resfirst', 'migr_acq', 'migr_pop1ctz', 'migr_pop3ctb', 'migr_imm8', 'migr_eipre', 'migr_eirtn']) {
  try {
    const d = await (await get(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${c}?lang=en&geo=ES&lastTimePeriod=1`, 120)).json()
    out.eurostat[c] = { label: d.label, t: Object.keys(d.dimension.time.category.index), dims: Object.fromEntries(d.id.filter(k => k !== 'time' && k !== 'geo').map(k => { const cat = d.dimension[k].category, ids = Object.keys(cat.index); return [k, ids.slice(0, 25).map(i => `${i}=${cat.label[i]}`).join(' | ') + (ids.length > 25 ? ` …(${ids.length})` : '')] })), valores: Object.keys(d.value ?? {}).length }
  } catch (e) { out.eurostat[c] = String(e.message) }
}
writeFileSync(here('../fuentes/sonda-migraciones.json'), JSON.stringify(out, null, 1))
console.log('ok')
