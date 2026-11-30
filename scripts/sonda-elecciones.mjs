// Sonda de Elecciones: tablas de resultados electorales en el INE (Tempus). Escribe fuentes/sonda-elecciones-ine.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const INE = 'https://servicios.ine.es/wstempus/js/ES'
const get = async (u, t = 90) => { const r = await fetch(u, { signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }
const out = { ops: [], tablas: {}, muestras: {} }
try {
  const ops = await get(`${INE}/OPERACIONES_DISPONIBLES`)
  out.ops = ops.filter(o => /lecci|electoral|voto|sufrag/i.test(o.Nombre)).map(o => [o.Id, o.Codigo, o.Nombre])
  for (const [id, , nom] of out.ops) { try { const ts = await get(`${INE}/TABLAS_OPERACION/${id}`, 60); out.tablas[nom] = ts.map(t => [t.Id, t.Nombre]) } catch (e) { out.tablas[nom] = String(e.message) } }
  const ids = Object.values(out.tablas).flat().filter(Array.isArray).filter(t => /congreso|generales|diputad/i.test(t[1])).slice(0, 12).map(t => t[0])
  for (const id of ids) { try { const d = await get(`${INE}/DATOS_TABLA/${id}?nult=2`, 90); out.muestras[id] = { n: d.length, s: d.slice(0, 10).map(s => `${s.Nombre} = ${s.Data?.map(x => x.Valor + '@' + (x.Anyo ?? x.Fecha)).join(', ')}`) } } catch (e) { out.muestras[id] = String(e.message) } }
} catch (e) { out.error = String(e.message) }
writeFileSync(here('../fuentes/sonda-elecciones-ine.json'), JSON.stringify(out, null, 1))
console.log('ok', out.ops.length)
