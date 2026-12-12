// ¿Dónde está tu renta?: la distribución de la renta neta equivalente de los hogares en España (Eurostat ilc_di01, encuesta de
// condiciones de vida), los puntos de corte de cada percentil del último año, y la escala de equivalencia para calcularla.
// → public/hogares/data/renta.json
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const B = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
const log = {}
async function tabla(code, q) {
  const r = await fetch(`${B}${code}?${q}`, { signal: AbortSignal.timeout(120000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const j = await r.json(), ids = j.id, size = j.size, cats = ids.map(k => Object.keys(j.dimension[k].category.index))
  const filas = []
  for (const [k, v] of Object.entries(j.value ?? {})) { let i = +k; const f = { v }; for (let d = ids.length - 1; d >= 0; d--) { f[ids[d]] = cats[d][i % size[d]]; i = Math.floor(i / size[d]) } filas.push(f) }
  log[code] = { dims: Object.fromEntries(ids.map((k, d) => [k, cats[d].slice(0, 120)])), filas: filas.length }
  return filas
}
const out = { fecha: new Date().toISOString().slice(0, 10) }
try {
  const f0 = await tabla('ilc_di01', 'geo=ES&geo=EU27_2020&lastTimePeriod=2')
  // la unidad puede venir como `currency` o como `unit`: euros y punto de corte (TC)
  const f = f0.filter(x => (x.currency ?? x.unit) === 'EUR' && x.indic_il === 'TC')
  const años = [...new Set(f.map(x => x.time))].sort(), año = años.filter(a => f.some(x => x.time === a && x.geo === 'ES' && /^P\d+$/.test(x.quantile))).at(-1) ?? años.at(-1)
  const corte = (g) => { const o = {}; for (const x of f) if (x.geo === g && x.time === año) o[x.quantile] = Math.round(x.v); return o }
  const es = corte('ES'), ue = corte('EU27_2020')
  const pct = (o) => Array.from({ length: 99 }, (_, i) => o['P' + (i + 1)] ?? null)
  out.año = año
  out.es = { p: pct(es), d: Array.from({ length: 9 }, (_, i) => es['D' + (i + 1)] ?? null) }
  out.ue = { p: pct(ue), d: Array.from({ length: 9 }, (_, i) => ue['D' + (i + 1)] ?? null) }
  log.cuantiles = Object.keys(es).slice(0, 200)
} catch (e) { log.error = String(e.message) }
try {
  // la mediana de la renta equivalente por tipo de hogar, para contexto
  const f = (await tabla('ilc_di03', 'geo=ES&lastTimePeriod=1')).filter(x => (x.currency ?? x.unit) === 'EUR' && x.indic_il === 'MED_E' && x.age === 'TOTAL' && x.sex === 'T')
  out.mediana = Math.round(f[0]?.v ?? 0) || null
} catch (e) { log.mediana = String(e.message) }
mkdirSync(here('../public/hogares/data'), { recursive: true })
if (out.es?.p?.some(x => x != null) || out.es?.d?.some(x => x != null)) writeFileSync(here('../public/hogares/data/renta.json'), JSON.stringify(out))
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/renta-log.json'), JSON.stringify(log, null, 1))
console.log('Renta:', out.año, 'percentiles', out.es?.p?.filter(x => x != null).length, 'deciles', out.es?.d?.filter(x => x != null).length, 'mediana', out.mediana, log.error ?? '', JSON.stringify(log.cuantiles ?? []).slice(0, 400))
