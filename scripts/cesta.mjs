// La cesta de la compra: índice de precios (IPCA de Eurostat) de productos concretos en España, mes a mes desde 2015.
// La tabla vieja (prc_hicp_midx, ECOICOP v1, índice 2015=100) acaba en diciembre de 2025; la nueva (prc_hicp_minr, ECOICOP v2,
// dimensión coicop18) sigue. Se empalman: si la nueva trae índice 2015=100 y coincide algún mes, se reescala a la vieja en el último
// mes común; si no, se prolonga con la tasa anual (índice de hace doce meses × (1 + tasa)).
// → public/economia/data/cesta.json
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const B = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
const log = {}

// [id, nombre, código v1, código v2]
const ITEMS = [
  ['total', 'Todo (IPCA general)', 'CP00', 'TOTAL'],
  ['alimentos', 'Alimentos y bebidas sin alcohol', 'CP01', 'CP01'],
  ['aceite', 'Aceite de oliva', 'CP01153', 'CP011513'],
  ['huevos', 'Huevos', 'CP01147', 'CP01148'],
  ['leche', 'Leche entera', 'CP01141', 'CP01141'],
  ['queso', 'Queso', 'CP01145', 'CP01145'],
  ['mantequilla', 'Mantequilla', 'CP01151', 'CP01152'],
  ['pan', 'Pan', 'CP01113', 'CP011131'],
  ['arroz', 'Arroz', 'CP01111', 'CP011111'],
  ['ternera', 'Carne de vacuno', 'CP01121', 'CP01121'],
  ['cerdo', 'Carne de cerdo', 'CP01122', 'CP01122'],
  ['pollo', 'Carne de ave', 'CP01124', 'CP01124'],
  ['pescado', 'Pescado', 'CP01131', 'CP01131'],
  ['fruta', 'Fruta fresca', 'CP01161', null],
  ['patatas', 'Patatas', 'CP01174', 'CP011751'],
  ['azucar', 'Azúcar', 'CP01181', 'CP01181'],
  ['chocolate', 'Chocolate y cacao', 'CP01183', 'CP01185'],
  ['cafe', 'Café', 'CP01211', 'CP01220'],
  ['zumos', 'Zumos', 'CP01223', 'CP01210'],
  ['vino', 'Vino', 'CP0212', 'CP0212'],
  ['cerveza', 'Cerveza', 'CP0213', 'CP0213'],
  ['tabaco', 'Tabaco', 'CP022', 'CP023'],
  ['luz', 'Electricidad', 'CP0451', 'CP0451'],
  ['gas', 'Gas', 'CP0452', 'CP0452'],
  ['agua', 'Agua del grifo', 'CP0441', 'CP0441'],
  ['alquiler', 'Alquiler de vivienda', 'CP041', 'CP041'],
  ['combustible', 'Carburantes', 'CP0722', 'CP0722'],
  ['restaurantes', 'Restaurantes y cafeterías', 'CP1111', 'CP1111'],
]

/** Serie temporal de un JSON-stat con una sola combinación salvo el tiempo. */
async function serie(tabla, q) {
  const u = `${B}${tabla}?${new URLSearchParams(q)}`
  const r = await fetch(u, { signal: AbortSignal.timeout(120000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const j = await r.json(), t = j.dimension?.time?.category?.index ?? {}
  const pos = Object.fromEntries(Object.entries(t).map(([k, i]) => [i, k]))
  return Object.entries(j.value ?? {}).map(([i, v]) => [pos[i], v]).filter(p => p[0] && v(p[1])).sort((a, b) => (a[0] < b[0] ? -1 : 1))
}
const v = (x) => typeof x === 'number' && Number.isFinite(x)
const mesMenos12 = (m) => `${+m.slice(0, 4) - 1}${m.slice(4)}`

const out = { fecha: new Date().toISOString().slice(0, 10), base: '2015=100', items: [] }
for (const [id, n, c1, c2] of ITEMS) {
  const L = (log[id] = {})
  let viejo = []
  try { viejo = await serie('prc_hicp_midx', { geo: 'ES', unit: 'I15', coicop: c1, sinceTimePeriod: '2015-01' }) } catch (e) { L.viejo = String(e.message) }
  L.viejo ??= `${viejo.length} meses, hasta ${viejo.at(-1)?.[0]}`
  const m = new Map(viejo)
  if (c2) {
    let idx = []
    try { idx = await serie('prc_hicp_minr', { geo: 'ES', unit: 'I15', coicop18: c2, sinceTimePeriod: '2024-01' }) } catch (e) { L.nuevoI15 = String(e.message) }
    const comun = idx.filter(p => m.has(p[0])).at(-1)
    if (comun && idx.length) {
      const f = m.get(comun[0]) / comun[1]
      for (const [t, x] of idx) if (t > comun[0]) m.set(t, x * f)
      L.empalme = `índice, reescalado en ${comun[0]} (×${f.toFixed(4)})`
    } else {
      let tasa = []
      try { tasa = await serie('prc_hicp_minr', { geo: 'ES', unit: 'RCH_A', coicop18: c2, sinceTimePeriod: '2026-01' }) } catch (e) { L.nuevoTasa = String(e.message) }
      for (const [t, r] of tasa) { const a = m.get(mesMenos12(t)); if (a != null && !m.has(t)) m.set(t, a * (1 + r / 100)) }
      L.empalme = `tasa anual, ${tasa.length} meses`
    }
  }
  const s = [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([t, x]) => [t, Math.round(x * 100) / 100])
  L.final = `${s.length} meses, ${s[0]?.[0]} a ${s.at(-1)?.[0]}`
  if (s.length >= 24) out.items.push({ id, n, serie: s })
}
// Fuera los productos que se quedaron en la tabla vieja (sin código en la nueva): con meses de retraso engañan
const mi = (m) => +m.slice(0, 4) * 12 + +m.slice(5, 7)
const ult = Math.max(...out.items.map(i => mi(i.serie.at(-1)[0])))
const viejos = out.items.filter(i => mi(i.serie.at(-1)[0]) < ult - 3)
for (const i of viejos) log[i.id].fuera = 'se quedó en ' + i.serie.at(-1)[0]
out.items = out.items.filter(i => !viejos.includes(i))
mkdirSync(here('../public/economia/data'), { recursive: true })
if (out.items.length) writeFileSync(here('../public/economia/data/cesta.json'), JSON.stringify(out))
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/cesta-log.json'), JSON.stringify(log, null, 1))
console.log(`Cesta: ${out.items.length} productos ·`, Object.entries(log).map(([k, l]) => `${k}: ${l.final} (${l.empalme ?? '-'})`).join(' · '))
