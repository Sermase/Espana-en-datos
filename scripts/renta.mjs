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
  // dimensiones: quant_inc (D1…D9, Q1…Q3, QU1…QU4, P1…P5, P95…P99), statinfo (TC = punto de corte), unit (EUR)
  const f = f0.filter(x => (x.currency ?? x.unit) === 'EUR' && (x.statinfo ?? x.indic_il) === 'TC')
  const q = (x) => x.quant_inc ?? x.quantile
  const pc = (c) => { let m; if ((m = c.match(/^P(\d+)$/))) return +m[1]; if ((m = c.match(/^D(\d+)$/))) return +m[1] * 10; if ((m = c.match(/^QU(\d)$/))) return +m[1] * 20; if ((m = c.match(/^Q(\d)$/))) return +m[1] * 25; return null }
  const años = [...new Set(f.filter(x => x.geo === 'ES').map(x => x.time))].sort(), año = años.at(-1)
  const puntos = (g) => { const o = new Map(); for (const x of f) { const p = pc(q(x)); if (x.geo === g && x.time === año && p != null && p > 0 && p < 100) o.set(p, Math.round(x.v)) } return [...o.entries()].sort((a, b) => a[0] - b[0]) }
  out.año = año
  out.es = puntos('ES')
  out.ue = puntos('EU27_2020')
  log.puntos = out.es.length
} catch (e) { log.error = String(e.message) }
try {
  // la mediana de la renta equivalente por tipo de hogar, para contexto
  const f = (await tabla('ilc_di03', 'geo=ES&lastTimePeriod=1')).filter(x => (x.currency ?? x.unit) === 'EUR' && (x.statinfo ?? x.indic_il) === 'MED_EI' && x.age === 'TOTAL' && x.sex === 'T')
  out.mediana = Math.round(f[0]?.v ?? 0) || null
} catch (e) { log.mediana = String(e.message) }
mkdirSync(here('../public/hogares/data'), { recursive: true })
if (out.es?.length >= 9) writeFileSync(here('../public/hogares/data/renta.json'), JSON.stringify(out))
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/renta-log.json'), JSON.stringify(log, null, 1))
console.log('Renta:', out.año, JSON.stringify(out.es), 'mediana', out.mediana, log.error ?? '')
