// Sonda: los códigos de la cesta de la compra en el IPCA de Eurostat (diciembre de 2026).
// Solo con [sonda]. Escribe fuentes/sonda-cesta.json: códigos y etiquetas de coicop (tabla vieja, índice 2015=100) y coicop18 (tabla nueva).
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const B = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
const out = { fecha: new Date().toISOString() }
for (const [k, u] of [
  ['viejo', `${B}prc_hicp_midx?geo=ES&unit=I15&time=2025-12&lang=en`],
  ['nuevo', `${B}prc_hicp_minr?geo=ES&unit=RCH_A&time=2026-10&lang=en`],
  ['nuevoUnidades', `${B}prc_hicp_minr?geo=ES&coicop18=TOTAL&time=2026-10&lang=en`],
]) {
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(120000) }); const j = await r.json()
    const dim = j.dimension ?? {}, cod = dim.coicop ?? dim.coicop18
    out[k] = { status: r.status, dims: Object.keys(dim), unidades: dim.unit?.category?.label, n: Object.keys(cod?.category?.label ?? {}).length, codigos: Object.entries(cod?.category?.label ?? {}).map(([c, l]) => `${c} ${l}`), valores: Object.keys(j.value ?? {}).length }
  } catch (e) { out[k] = String(e.message) }
}
writeFileSync(here('../fuentes/sonda-cesta.json'), JSON.stringify(out, null, 1))
console.log('Sonda cesta:', Object.entries(out).map(([k, v]) => `${k}: ${typeof v === 'object' ? v.n + ' códigos' : v}`).join(' · '))
