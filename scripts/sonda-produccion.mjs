// Sonda de producción: tablas de la Encuesta Industrial de Productos (INE), VAB por ramas (Eurostat) y empresas con ingresos en Wikidata.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const T = (ms) => AbortSignal.timeout(ms)
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const out = { eiap: {}, est: {}, wd: {} }
const INE = 'https://servicios.ine.es/wstempus/js/ES'
try { const ts = await (await fetch(`${INE}/TABLAS_OPERACION/93`, { signal: T(90000) })).json(); out.eiap.tablas = ts.map(t => `${t.Id} ${t.Nombre}`)
  for (const t of ts.slice(0, 6)) { try { const d = await (await fetch(`${INE}/DATOS_TABLA/${t.Id}?nult=1`, { signal: T(120000) })).json(); out.eiap[t.Id] = { n: d.length, s: d.slice(0, 15).map(x => x.Nombre + ' = ' + (x.Data ?? []).map(v => `${v.Valor}@${v.Anyo}`).join(',')) } } catch (e) { out.eiap[t.Id] = String(e.message) } }
} catch (e) { out.eiap.error = String(e.message) }
for (const id of [60274]) { try { const d = await (await fetch(`${INE}/DATOS_TABLA/${id}?nult=1`, { signal: T(120000) })).json(); out.eiap['ipi' + id] = d.filter(x => /Índice/.test(x.Nombre)).map(x => x.Nombre).slice(0, 40) } catch (e) { out.eiap['ipi' + id] = String(e.message) } }
const EST = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
for (const [c, q] of [['nama_10_a64', 'geo=ES&na_item=B1G&lastTimePeriod=1'], ['nama_10_a10', 'geo=ES&na_item=B1G&lastTimePeriod=2']]) {
  try { const j = await (await fetch(`${EST}${c}?lang=en&${q}`, { signal: T(150000) })).json(); out.est[c] = { dims: Object.fromEntries(Object.entries(j.dimension).map(([d, v]) => [d, Object.entries(v.category.label).map(([a, b]) => a + '=' + b.slice(0, 60))])), n: Object.keys(j.value).length } } catch (e) { out.est[c] = String(e.message) }
}
const q = `SELECT ?c ?cLabel ?v ?u ?t WHERE { ?c wdt:P17 wd:Q29; p:P2139 ?st. ?st psv:P2139 [wikibase:quantityAmount ?v; wikibase:quantityUnit ?u]; pq:P585 ?t. SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }`
try { const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...UA, accept: 'application/sparql-results+json' }, signal: T(120000) }); const j = await r.json(); const b = j.results.bindings
  out.wd.n = b.length; out.wd.empresas = new Set(b.map(x => x.c.value)).size
  const año = {}; b.forEach(x => { const a = x.t.value.slice(0, 4); año[a] = (año[a] ?? 0) + 1 }); out.wd.porAño = año
  out.wd.unidades = [...new Set(b.map(x => x.u.value.split('/').pop()))]
  out.wd.top = b.filter(x => x.u.value.endsWith('Q4916')).sort((a, b) => b.v.value - a.v.value).slice(0, 40).map(x => `${x.cLabel.value} ${Math.round(x.v.value / 1e6)} M€ ${x.t.value.slice(0, 4)}`)
} catch (e) { out.wd.error = String(e.message) }
writeFileSync(here('../fuentes/sonda-produccion.json'), JSON.stringify(out, null, 1)); console.log('ok')
