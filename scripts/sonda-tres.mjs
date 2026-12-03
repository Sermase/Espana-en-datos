// Sonda de tres temas (Naturaleza, Cultura, Empresas): qué hay en Eurostat, el INE y Wikidata. Escribe fuentes/sonda-tres.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const out = { eurostat: {}, ine: {}, wikidata: {}, prueba: {} }
const T = (ms) => AbortSignal.timeout(ms)
try {
  const toc = await (await fetch('https://ec.europa.eu/eurostat/api/dissemination/catalogue/toc/txt?lang=en', { signal: T(120000) })).text()
  const filas = toc.split('\n').map(l => l.split('\t').map(x => x.replace(/^"|"$/g, '').trim())).filter(c => c[2] === 'dataset' || c[2] === 'table')
  const KW = { natura: /natura 2000|protected area|biodivers|bird|forest|wood|land cover|land use|wildfire|burnt|tree/i, cultura: /cultur|cinema|film|museum|heritage|librar|book|music|theatre|performing|reading|leisure|sport/i, empresas: /enterprise|business demograph|bankrupt|industrial production|production in industry|start-up|high-growth|SME|firm/i }
  for (const [k, re] of Object.entries(KW)) out.eurostat[k] = filas.filter(c => re.test(c[0])).map(c => c[1] + ' · ' + c[0] + ' · ' + (c[4] || '')).slice(0, 140)
} catch (e) { out.eurostat.error = String(e.message) }
try {
  const INE = 'https://servicios.ine.es/wstempus/js/ES'
  const ops = await (await fetch(`${INE}/OPERACIONES_DISPONIBLES`, { signal: T(90000) })).json()
  const sel = ops.filter(o => /empresa|DIRCE|industri|sociedades|concurs|cultur|bibliotec|cine|teatro|museo|deport|monte|forest|incendi|natural|medio ambiente|ocio|patrimonio/i.test(o.Nombre))
  for (const o of sel) { try { const ts = await (await fetch(`${INE}/TABLAS_OPERACION/${o.Id}`, { signal: T(60000) })).json(); out.ine[`${o.Id} ${o.Codigo} ${o.Nombre}`] = ts.slice(0, 60).map(t => `${t.Id} ${t.Nombre} [${t.Anyo_Periodo_ini ?? ''}-${t.Ultima_Modificacion ?? ''}]`) } catch (e) { out.ine[o.Nombre] = String(e.message) } }
} catch (e) { out.ine.error = String(e.message) }
const sparql = async (q) => { const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...UA, accept: 'application/sparql-results+json' }, signal: T(90000) }); const j = await r.json(); return j.results.bindings }
const Q = {
  parques: 'SELECT ?i ?iLabel ?area ?ini ?coord WHERE { ?i wdt:P31 wd:Q46169; wdt:P17 wd:Q29. OPTIONAL { ?i wdt:P2046 ?area } OPTIONAL { ?i wdt:P571 ?ini } OPTIONAL { ?i wdt:P625 ?coord } SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }',
  unesco: 'SELECT ?i ?iLabel ?ini ?coord WHERE { ?i wdt:P1435 wd:Q9259; wdt:P17 wd:Q29. OPTIONAL { ?i p:P1435 [ps:P1435 wd:Q9259; pq:P580 ?ini] } OPTIONAL { ?i wdt:P625 ?coord } SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }',
  museos: 'SELECT (COUNT(DISTINCT ?i) AS ?n) WHERE { ?i wdt:P31/wdt:P279* wd:Q33506; wdt:P17 wd:Q29; wdt:P625 ?c }',
  reservasBiosfera: 'SELECT ?i ?iLabel ?ini ?coord WHERE { ?i wdt:P31 wd:Q158454; wdt:P17 wd:Q29. OPTIONAL { ?i wdt:P571 ?ini } OPTIONAL { ?i wdt:P625 ?coord } SERVICE wikibase:label { bd:serviceParam wikibase:language "es". } }',
}
for (const [k, q] of Object.entries(Q)) { try { const b = await sparql(q); out.wikidata[k] = { n: b.length, m: b.slice(0, 8).map(x => Object.fromEntries(Object.entries(x).map(([a, v]) => [a, v.value]))) } } catch (e) { out.wikidata[k] = String(e.message) } await new Promise(r => setTimeout(r, 1500)) }
for (const c of ['env_bio4', 'lan_lcv_ovw', 'env_bio2', 'for_area', 'cult_emp_sex', 'bd_size', 'sts_inpr_m', 'ilc_scp03', 'cult_ent_num']) {
  try { const r = await fetch(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${c}?geo=ES&lang=EN`, { signal: T(90000) }); const j = await r.json(); out.prueba[c] = r.ok ? { label: j.label, dims: Object.fromEntries(Object.entries(j.dimension).map(([d, v]) => [d, Object.entries(v.category.label).slice(0, 25).map(([a, b]) => a + '=' + b)])), n: Object.keys(j.value).length } : j } catch (e) { out.prueba[c] = String(e.message) }
}
writeFileSync(here('../fuentes/sonda-tres.json'), JSON.stringify(out, null, 1)); console.log('ok')
