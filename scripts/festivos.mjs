// Fiestas laborales de cada comunidad autónoma, de la resolución anual de la Dirección General de Trabajo en el BOE
// («relación de fiestas laborales para el año AAAA», se publica en otoño del año anterior).
// Busca la resolución en los sumarios del BOE (API de datos abiertos) y guarda su identificador en fuentes/festivos-ids.json
// para no volver a buscarla; luego lee la tabla del anexo del XML del documento.
// → public/sociedad/data/festivos.json. Las dos fiestas locales de cada municipio no están: van en los boletines provinciales.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'user-agent': 'espana-en-datos (GitHub Actions; datos abiertos del BOE)' }
async function pide(url, { accept, texto, intentos = 2 } = {}) {
  let err
  for (let k = 0; k < intentos; k++) {
    try { const r = await fetch(url, { headers: { ...UA, ...(accept ? { accept } : {}) }, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return texto ? r.text() : r.json() } catch (e) { err = e; await new Promise(r => setTimeout(r, 1500 * (k + 1))) }
  }
  throw err
}
const A = (x) => (x == null ? [] : Array.isArray(x) ? x : [x])
const IDS = here('../fuentes/festivos-ids.json')
const ids = existsSync(IDS) ? JSON.parse(readFileSync(IDS, 'utf8')) : {}
const log = { buscados: {}, tablas: {} }

/** Recorre los sumarios del BOE del otoño anterior buscando la resolución del año `y`. */
async function busca(y) {
  const d0 = Date.UTC(y - 1, 8, 1), d1 = Date.UTC(y - 1, 11, 31)
  for (let t = d0; t <= d1; t += 864e5) {
    const f = new Date(t).toISOString().slice(0, 10).replaceAll('-', '')
    let j
    try { j = await pide(`https://www.boe.es/datosabiertos/api/boe/sumario/${f}`, { accept: 'application/json', intentos: 1 }) } catch { continue }
    for (const d of A(j.data?.sumario?.diario)) for (const s of A(d.seccion)) for (const dep of A(s.departamento)) {
      const items = [...A(dep.item), ...A(dep.epigrafe).flatMap(e => A(e.item))]
      for (const it of items) if (new RegExp(`fiestas laborales para el año ${y}`, 'i').test(it.titulo ?? '') && /Dirección General de Trabajo/i.test(it.titulo)) {
        log.buscados[y] = { fecha: f, id: it.identificador, titulo: it.titulo }
        return it.identificador
      }
    }
  }
  return null
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const limpia = (h) => h.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim()
const REG = [[/Andaluc/, 'Andalucía'], [/Arag/, 'Aragón'], [/Asturias/, 'Asturias'], [/Balears|Baleares/, 'Illes Balears'], [/Canarias/, 'Canarias'], [/Cantabria/, 'Cantabria'], [/Mancha/, 'Castilla-La Mancha'], [/Le[oó]n/, 'Castilla y León'], [/Catalu/, 'Cataluña'], [/Extremadura/, 'Extremadura'], [/Galicia/, 'Galicia'], [/Madrid/, 'Madrid'], [/Murcia/, 'Región de Murcia'], [/Navarra/, 'Navarra'], [/Vasco|Euskadi/, 'País Vasco'], [/Rioja/, 'La Rioja'], [/Valencia/, 'Comunitat Valenciana'], [/Ceuta/, 'Ceuta'], [/Melilla/, 'Melilla']]
const nombreRegion = (c) => REG.find(([re]) => re.test(c))?.[1] ?? c.replace(/\s*\(\d+\)$/, '')
const marca = (c) => { const m = c.match(/\*+/); return m ? m[0].length : 0 }

/** La tabla del anexo: primera fila con nombres de comunidades; cada fila siguiente, una fecha y una marca por comunidad. */
function tabla(xml, y) {
  const tablas = [...xml.matchAll(/<table[\s\S]*?<\/table>/gi)].map(m => m[0])
  for (const tb of tablas) {
    const filas = [...tb.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(m => [...m[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => limpia(c[1])))
    const cab = filas.find(f => f.some(c => /Andaluc/i.test(c)))
    if (!cab) continue
    const i0 = cab.findIndex(c => /Andaluc/i.test(c))
    const regiones = cab.slice(i0).map(nombreRegion)
    const dias = []
    let mes = -1
    for (const f of filas) {
      if (f === cab) continue
      const k = MESES.indexOf((f[0] ?? '').toLowerCase().trim())
      if (k >= 0 && f.slice(1).every(c => !c)) { mes = k; continue }
      if (f.length < regiones.length + 1) continue
      // «1 Año Nuevo.» bajo la fila del mes; por si acaso, también «1 de enero. Año Nuevo.»
      const txt = f.slice(0, f.length - regiones.length).join(' ')
      let m = txt.match(/^(\d{1,2})\s+(?:de\s+([a-záéíóú]+)\.?\s*)?(.*)$/i), mm = mes
      if (m?.[2] && MESES.includes(m[2].toLowerCase())) mm = MESES.indexOf(m[2].toLowerCase())
      if (!m || mm < 0) continue
      const fecha = `${y}-${String(mm + 1).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`
      dias.push({ f: fecha, n: m[3].replace(/^[\s.,:–-]+|[\s.]+$/g, '').replace(/\s*\(\d+\)$/, ''), m: f.slice(f.length - regiones.length).map(marca) })
    }
    log.tablas[y] = { filas: filas.length, cab, ejemplo: filas.slice(0, 4) }
    if (dias.length) return { regiones, dias }
  }
  log.tablas[y] ??= { sinTabla: tablas.length, principio: xml.slice(0, 1500) }
  return null
}

const año = new Date().getUTCFullYear()
const out = { fecha: new Date().toISOString().slice(0, 10), años: {} }
for (const y of [año - 1, año, año + 1]) {
  try {
    let id = ids[y]
    if (!id) { id = await busca(y); if (id) ids[y] = id }
    if (!id) { log.buscados[y] ??= 'no encontrado'; continue }
    const xml = await pide(`https://www.boe.es/diario_boe/xml.php?id=${id}`, { texto: true })
    const t = tabla(xml, y)
    if (t) out.años[y] = { id, url: `https://www.boe.es/diario_boe/txt.php?id=${id}`, ...t }
  } catch (e) { log.buscados[y] = String(e.message) }
}
writeFileSync(IDS, JSON.stringify(ids, null, 1))
writeFileSync(here('../fuentes/festivos-log.json'), JSON.stringify(log, null, 1))
if (Object.keys(out.años).length) {
  mkdirSync(here('../public/sociedad/data'), { recursive: true })
  writeFileSync(here('../public/sociedad/data/festivos.json'), JSON.stringify(out))
}
console.log('Festivos:', Object.entries(out.años).map(([y, v]) => `${y}: ${v.dias.length} días, ${v.regiones.length} regiones (${v.id})`).join(' · ') || 'nada', '·', JSON.stringify(log.buscados))
