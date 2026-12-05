// Sonda para Presupuestos: guarda las páginas de descarga de Hacienda (CONPREL de entidades locales y presupuestos y
// liquidaciones de las comunidades) para ver sus formularios y rutas. Solo con [sonda].
// Escribe fuentes/sonda-presupuestos/*.html y fuentes/sonda-presupuestos.json.
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const dir = here('../fuentes/sonda-presupuestos'); mkdirSync(dir, { recursive: true })
const out = { fecha: new Date().toISOString(), paginas: {} }
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const PAG = {
  conprel: 'https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL',
  conprelJs: 'https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL/Scripts/mapaEs.js',
  ccaaDescargaPres: 'https://serviciostelematicosext.hacienda.gob.es/SGCIEF/PublicacionPresupuestos/aspx/SelDescargaDC.aspx',
  ccaaDescargaLiq: 'https://serviciostelematicosext.hacienda.gob.es/SGCIEF/PublicacionLiquidaciones/aspx/SelDescargaDC.aspx',
  ccaaDescargaLiqF: 'https://serviciostelematicosext.hacienda.gob.es/SGCIEF/PublicacionLiquidaciones/aspx/SeldescargaDF.aspx',
}
for (const [n, u] of Object.entries(PAG)) {
  try {
    const r = await fetch(u, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(60000) })
    const t = await r.text()
    writeFileSync(`${dir}/${n}.${n.endsWith('Js') ? 'js' : 'html'}`, t)
    out.paginas[n] = { estado: r.status, url: r.url, bytes: t.length, cookies: r.headers.get('set-cookie')?.slice(0, 200) ?? null,
      formularios: [...t.matchAll(/<(select|input)[^>]*name="([^"]+)"[^>]*>/gi)].map(m => m[2]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 60),
      rutas: [...new Set([...t.matchAll(/["'](\/?[A-Za-z0-9_/.-]*(?:Consulta|Descarga|descarga|Ficher|Excel|Datos|api)[A-Za-z0-9_/.?=-]*)["']/g)].map(m => m[1]))].slice(0, 80) }
  } catch (e) { out.paginas[n] = { error: String(e.message) } }
}
writeFileSync(here('../fuentes/sonda-presupuestos.json'), JSON.stringify(out, null, 1))
console.log('sonda presupuestos', Object.fromEntries(Object.entries(out.paginas).map(([k, v]) => [k, v.estado ?? v.error])))
