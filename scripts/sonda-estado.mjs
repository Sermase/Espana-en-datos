// Sonda: vías oficiales para los precios de carburantes cuando la API REST no conecta (diciembre de 2026).
// Solo con [sonda]. Escribe fuentes/sonda-carburantes.json: estado, tamaño y principio de cada respuesta.
import { writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import dns from 'node:dns/promises'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const out = { fecha: new Date().toISOString(), dns: {}, pruebas: {} }
for (const h of ['energia.serviciosmin.gob.es', 'sedeaplicaciones.minetur.gob.es', 'geoportalgasolineras.es']) {
  try { out.dns[h] = await dns.lookup(h, { all: true }) } catch (e) { out.dns[h] = String(e.code ?? e.message) }
}
const C = [
  ['rest-nuevo', 'https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/EstacionesTerrestres/'],
  ['rest-nuevo-ipv6', 'https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/EstacionesTerrestres/', '-6'],
  ['rest-nuevo-listados', 'https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/Listados/Provincias/'],
  ['geoportal-inicio', 'https://geoportalgasolineras.es/geoportal-instalaciones/Inicio'],
  ['geoportal-xls', 'https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls'],
  ['geoportal-descargas', 'https://geoportalgasolineras.es/geoportal-instalaciones/DescargarFicheros'],
  ['datos-gob', 'https://datos.gob.es/apidata/catalog/dataset/title/carburantes.json'],
]
for (const [k, u, ip] of C) {
  try {
    const args = ['-sS', ...(ip ? [ip] : []), '--connect-timeout', '25', '--max-time', '120', '-o', '/tmp/sonda.bin', '-w', '%{http_code} %{size_download} %{content_type} %{remote_ip} %{time_connect}', '-A', 'espana-en-datos (GitHub Actions)', u]
    const w = execFileSync('curl', args).toString()
    const cuerpo = execFileSync('head', ['-c', '600', '/tmp/sonda.bin']).toString('latin1')
    out.pruebas[k] = { u, w, cuerpo: cuerpo.replace(/\s+/g, ' ').slice(0, 600), enlaces: [...cuerpo.matchAll(/href="([^"]+\.(?:xls|xlsx|csv|json|zip)[^"]*)"/g)].map(m => m[1]).slice(0, 20) }
  } catch (e) { out.pruebas[k] = { u, error: String(e.stderr ?? e.message).trim().slice(0, 300) } }
}
writeFileSync(here('../fuentes/sonda-carburantes.json'), JSON.stringify(out, null, 1))
console.log('Sonda carburantes:', Object.entries(out.pruebas).map(([k, v]) => `${k}: ${v.w ?? v.error}`).join(' · '))
