// Sonda de Elecciones: resultados electorales por municipio en el catálogo datos.gob.es. Escribe fuentes/sonda-elecciones-dgob.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const out = { busquedas: {}, cabeceras: {} }
const get = async (u) => { const r = await fetch(u, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(90000) }); return [r.status, await r.text()] }
for (const kw of ['elecciones', 'resultados-electorales', 'congreso', 'electoral']) {
  try { const [st, t] = await get(`https://datos.gob.es/apidata/catalog/dataset/keyword/${kw}.json?_pageSize=100`); let j = null; try { j = JSON.parse(t) } catch {}
    out.busquedas[kw] = j ? (j.result?.items ?? []).map(d => ({ t: [].concat(d.title).map(x => x._value ?? x).join(' | ').slice(0, 160), pub: d.publisher, dist: [].concat(d.distribution ?? []).map(x => [x.accessURL, x.format?.value ?? x.format]).slice(0, 6) })) : [st, t.slice(0, 300)] } catch (e) { out.busquedas[kw] = String(e.message) }
}
const urls = new Set(Object.values(out.busquedas).flat().filter(x => x?.dist).flatMap(x => x.dist.map(d => d[0])).filter(u => /interior|electoral|elecci/i.test(u ?? '')))
for (const u of [...urls].slice(0, 15)) { try { const r = await fetch(u, { method: 'GET', signal: AbortSignal.timeout(60000) }); const b = await r.arrayBuffer(); out.cabeceras[u] = [r.status, r.headers.get('content-type'), b.byteLength, Buffer.from(b.slice(0, 120)).toString('latin1')] } catch (e) { out.cabeceras[u] = String(e.message) } }
writeFileSync(here('../fuentes/sonda-elecciones-dgob.json'), JSON.stringify(out, null, 1)); console.log('ok')
