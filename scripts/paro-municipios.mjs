// Paro registrado por municipio (SEPE, datos abiertos): un CSV por año con una fila por municipio y mes.
// Las direcciones se descubren en el catálogo de datos.gob.es (conjunto ea0041513-paro-registrado-por-municipio).
// → public/poblacion/data/paro.json: por código INE del municipio, el paro del último mes y del mismo mes del año anterior,
// y la serie nacional mes a mes. Es paro REGISTRADO en las oficinas de empleo, no la tasa de paro de la EPA.
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'user-agent': 'espana-en-datos (GitHub Actions; datos abiertos)' }
const log = { distribuciones: [], csv: {} }
async function pide(url, { texto = true, t = 180000 } = {}) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(t) })
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`)
  if (!texto) return r.json()
  const b = Buffer.from(await r.arrayBuffer())
  // el SEPE suele servir en Latin-1: si el UTF-8 trae caracteres de sustitución, se relee
  const u = b.toString('utf8')
  return u.includes('�') ? b.toString('latin1') : u
}

// 1. Catálogo: las distribuciones CSV con su año
const cat = await pide('https://datos.gob.es/apidata/catalog/dataset/ea0041513-paro-registrado-por-municipio.json', { texto: false })
const item = cat.result?.items?.[0] ?? {}
const dist = [item.distribution ?? []].flat()
for (const d of dist) {
  const url = d.accessURL ?? d.downloadURL, fmt = JSON.stringify(d.format ?? ''), tit = JSON.stringify(d.title ?? '')
  log.distribuciones.push({ url, fmt: fmt.slice(0, 80), tit: tit.slice(0, 120) })
}
const csvs = log.distribuciones.filter(d => /csv/i.test(d.url ?? '') || /csv/i.test(d.fmt)).map(d => ({ ...d, año: +((d.url ?? '').match(/(20\d\d)/)?.[1] ?? (d.tit.match(/(20\d\d)/)?.[1] ?? 0)) })).filter(d => d.año).sort((a, b) => b.año - a.año)

// 2. Los dos últimos años: el último mes publicado y el mismo mes de un año antes
const sep = (l) => (l.split(';').length > l.split(',').length ? ';' : ',')
// «<5»: el SEPE no da cifras de menos de cinco; se guarda como -5
const num = (s) => { if (/^\s*<\s*5\s*$/.test(String(s ?? ''))) return -5; const v = Number(String(s ?? '').replace(/\./g, '').replace(',', '.').trim()); return Number.isFinite(v) ? v : null }
const filasPorMes = new Map() // 'AAAAMM' → Map(cod INE → total)
for (const c of csvs.slice(0, 2)) {
  try {
    const txt = await pide(c.url)
    const lineas = txt.split(/\r?\n/).filter(l => l.trim())
    const ih = lineas.findIndex(l => /c[oó]digo\s*municipio/i.test(l) && /c[oó]digo\s*mes/i.test(l))
    const s = sep(lineas[ih] ?? lineas[0]), cab = (lineas[ih] ?? '').split(s).map(x => x.replace(/"/g, '').trim())
    log.csv[c.año] = { url: c.url, lineas: lineas.length, cab, ejemplo: lineas.slice(ih + 1, ih + 3) }
    const k = (re) => cab.findIndex(x => re.test(x))
    const iMes = k(/^c[oó]digo\s*mes|^mes$/i), iMun = k(/c[oó]digo\s*municipio/i), iTot = k(/total\s*paro/i)
    log.csv[c.año].columnas = { iMes, iMun, iTot }
    if (iMes < 0 || iMun < 0 || iTot < 0) continue
    for (const l of lineas.slice(ih + 1)) {
      const f = l.split(s).map(x => x.replace(/"/g, '').trim())
      const mes = f[iMes]?.replace(/\D/g, '').slice(0, 6), cod = f[iMun]?.replace(/\D/g, '').padStart(5, '0'), v = num(f[iTot])
      if (!mes || mes.length < 6 || !cod || v == null) continue
      if (!filasPorMes.has(mes)) filasPorMes.set(mes, new Map())
      filasPorMes.get(mes).set(cod, v)
    }
  } catch (e) { log.csv[c.año] = { url: c.url, error: String(e.message) } }
}
const meses = [...filasPorMes.keys()].sort()
log.meses = meses
if (meses.length) {
  const ult = meses.at(-1), ant = String(+ult.slice(0, 4) - 1) + ult.slice(4)
  const U = filasPorMes.get(ult), P = filasPorMes.get(ant)
  const m = {}
  for (const [cod, v] of U) m[cod] = P?.has(cod) ? [v, P.get(cod)] : [v]
  const serie = meses.map(x => [x, [...filasPorMes.get(x).values()].reduce((a, b) => a + (b > 0 ? b : 0), 0)])
  mkdirSync(here('../public/poblacion/data'), { recursive: true })
  writeFileSync(here('../public/poblacion/data/paro.json'), JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), mes: ult, mesAnt: P ? ant : null, m, serie }))
  console.log(`Paro por municipios: ${U.size} municipios, ${ult}${P ? ' frente a ' + ant : ''}; total ${serie.at(-1)[1]}`)
} else console.log('Paro por municipios: sin datos')
// 3. Contratos registrados por municipio (mismo catálogo): los últimos doce meses publicados, total e indefinidos
try {
  const cc = await pide('https://datos.gob.es/apidata/catalog/dataset/ea0041513-contratos-registrados-por-municipio.json', { texto: false })
  const ds = [cc.result?.items?.[0]?.distribution ?? []].flat().map(d => d.accessURL ?? d.downloadURL).filter(u => /csv/i.test(u ?? '')).map(u => ({ u, año: +(u.match(/(20\d\d)/)?.[1] ?? 0) })).filter(x => x.año).sort((a, b) => b.año - a.año)
  const porMes = new Map()
  log.contratos = { urls: ds.slice(0, 3).map(x => x.u) }
  for (const c of ds.slice(0, 2)) {
    const txt = await pide(c.u), lineas = txt.split(/\r?\n/).filter(l => l.trim())
    const ih = lineas.findIndex(l => /c[oó]digo\s*municipio/i.test(l) && /c[oó]digo\s*mes/i.test(l))
    const cab = (lineas[ih] ?? '').split(';').map(x => x.replace(/"/g, '').trim())
    log.contratos[c.año] = { cab, ejemplo: lineas.slice(ih + 1, ih + 3) }
    const k = (re) => cab.findIndex(x => re.test(x))
    const iMes = k(/c[oó]digo\s*mes/i), iMun = k(/c[oó]digo\s*municipio/i), iTot = k(/total\s*contratos/i)
    const iInd = cab.map((x, i) => (/indefinid/i.test(x) ? i : -1)).filter(i => i >= 0)
    log.contratos[c.año].columnas = { iMes, iMun, iTot, iInd }
    if (iMes < 0 || iMun < 0 || iTot < 0) continue
    for (const l of lineas.slice(ih + 1)) {
      const f = l.split(';').map(x => x.replace(/"/g, '').trim()), mes = f[iMes]?.replace(/\D/g, '').slice(0, 6), cod = f[iMun]?.replace(/\D/g, '').padStart(5, '0')
      if (!mes || mes.length < 6 || !cod) continue
      const tot = num(f[iTot]), ind = iInd.reduce((a, i) => { const v = num(f[i]); return a + (v != null && v > 0 ? v : 0) }, 0)
      if (tot == null) continue
      if (!porMes.has(mes)) porMes.set(mes, new Map())
      porMes.get(mes).set(cod, [tot, ind])
    }
  }
  const ms = [...porMes.keys()].sort().slice(-12)
  if (ms.length === 12) {
    const suma = {}
    for (const m of ms) for (const [cod, [t, i]] of porMes.get(m)) { const a = (suma[cod] ??= [0, 0]); if (t > 0) a[0] += t; a[1] += i }
    writeFileSync(here('../public/poblacion/data/contratos.json'), JSON.stringify({ fecha: new Date().toISOString().slice(0, 10), desde: ms[0], hasta: ms.at(-1), m: suma }))
    console.log(`Contratos por municipios: ${Object.keys(suma).length} municipios, ${ms[0]}-${ms.at(-1)}`)
  } else console.log('Contratos por municipios: meses', ms.length)
} catch (e) { log.contratos = { ...(log.contratos ?? {}), error: String(e.message) } }
console.log(JSON.stringify(log.contratos ?? {}).slice(0, 2500))
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/paro-municipios-log.json'), JSON.stringify(log, null, 1))
console.log(JSON.stringify({ csvs: csvs.slice(0, 4).map(c => c.url), csv: Object.fromEntries(Object.entries(log.csv).map(([k, v]) => [k, { ...v, ejemplo: v.ejemplo?.map(x => x.slice(0, 300)) }])) }).slice(0, 3000))
