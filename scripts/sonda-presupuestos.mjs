// Sonda para Presupuestos (CONPREL de Hacienda: entidades locales y comunidades) y Contratos públicos (ATOM de la
// Plataforma de Contratación). Apunta estados, tamaños, enlaces y un trozo del contenido. Solo con [sonda].
// Escribe fuentes/sonda-presupuestos.json.
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const out = { fecha: new Date().toISOString(), paginas: {}, datosGob: {}, contratos: {} }
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function pagina(nombre, u, max = 4000) {
  try {
    const r = await fetch(u, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(60000) })
    const ct = r.headers.get('content-type') ?? '', len = r.headers.get('content-length')
    const o = { estado: r.status, url: r.url, tipo: ct, largo: len }
    if (/text|html|xml|json|atom/.test(ct)) {
      const t = await r.text(); o.bytes = t.length
      o.enlaces = [...new Set([...t.matchAll(/(?:href|src)\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]))].filter(h => /\.(zip|mdb|accdb|xlsx?|csv|aspx|atom|json)(\?|$)|descarg|download|conprel|liquid|presupuest/i.test(h)).slice(0, 120)
      o.inicio = t.slice(0, max)
      o.entradas = (t.match(/<entry>/g) ?? []).length
    } else { await r.body?.cancel() }
    out.paginas[nombre] = o
  } catch (e) { out.paginas[nombre] = { error: String(e.message) } }
}
await pagina('conprel', 'https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL')
await pagina('conprelDescargas', 'https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL/Consulta/DescargaFicheros')
await pagina('ccaaPresupuestos', 'https://serviciostelematicosext.hacienda.gob.es/SGCIEF/PublicacionPresupuestos/aspx/inicio.aspx')
await pagina('ccaaLiquidaciones', 'https://serviciostelematicosext.hacienda.gob.es/SGCIEF/PublicacionLiquidaciones/aspx/menuInicio.aspx')
for (const id of ['e05250001-presupuestos-y-liquidaciones-de-las-entidades-locales-datos-agregados', 'e05250001-presupuestos-y-liquidaciones-de-las-entidades-locales-datos-individuales', 'e05250001-liquidacion-de-presupuestos-de-las-comunidades-y-ciudades-autonomas-base-de-datos']) {
  try {
    const r = await fetch(`https://datos.gob.es/apidata/catalog/dataset/${id}.json`, { headers: UA, signal: AbortSignal.timeout(60000) })
    const j = await r.json(), it = j.result?.items?.[0] ?? {}
    const dist = [].concat(it.distribution ?? []).map(d => ({ url: d.accessURL, formato: d.format?.value ?? d.format, titulo: [].concat(d.title ?? []).map(t => t._value ?? t).join(' | ') }))
    out.datosGob[id] = { estado: r.status, modificado: it.modified, dist }
  } catch (e) { out.datosGob[id] = { error: String(e.message) } }
}
// Contratos: el ATOM vivo (última página) y un fichero mensual
await pagina('placspAtom', 'https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_643/licitacionesPerfilesContratanteCompleto3.atom', 6000)
const m = new Date(); m.setMonth(m.getMonth() - 1); const ym = `${m.getFullYear()}${String(m.getMonth() + 1).padStart(2, '0')}`
for (const [n, u] of [['placspMes', `https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_643/licitacionesPerfilesContratanteCompleto3_${ym}.zip`], ['placspAgregadas', `https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_1044/PlataformasAgregadasSinMenores_${ym}.zip`], ['placspMenores', `https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_1143/contratosMenoresPerfilesContratantes_${ym}.zip`]]) {
  try { const r = await fetch(u, { method: 'HEAD', headers: UA, signal: AbortSignal.timeout(60000) }); out.contratos[n] = { u, estado: r.status, largo: r.headers.get('content-length'), tipo: r.headers.get('content-type') } } catch (e) { out.contratos[n] = { u, error: String(e.message) } }
}
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/sonda-presupuestos.json'), JSON.stringify(out, null, 1))
console.log('sonda presupuestos', Object.keys(out.paginas), Object.keys(out.contratos))
