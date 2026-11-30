// Sonda de Elecciones: dónde publica Interior los resultados del 29-N y los históricos. Escribe fuentes/sonda-elecciones.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36' }
const out = { paginas: {}, js: {}, zips: {}, json: {} }
const get = async (u, t = 60) => { const r = await fetch(u, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(t * 1000) }); return r }
const enlaces = (base, html) => [...html.matchAll(/(?:href|src)=["']([^"'#]+)["']/g)].map(m => { try { return new URL(m[1], base).href } catch { return null } }).filter(Boolean)
const cola = ['https://29neleccionesgenerales.es/', 'https://www.29neleccionesgenerales.es/', 'https://resultados.29neleccionesgenerales.es/', 'https://resultados.generales29n.es/', 'https://resultados.generales2026.es/', 'https://resultados.29neleccionesgenerales.es/congreso/', 'https://infoelectoral.interior.gob.es/es/elecciones-celebradas/area-de-descargas/', 'https://resultados.generales23j.es/', 'https://www.interior.gob.es/opencms/es/detalle/articulo/Dispositivo-de-recepcion-de-resultados-provisionales-para-las-Elecciones-Generales-del-29-de-noviembre-de-2026/']
const vistas = new Set()
while (cola.length && vistas.size < 40) {
  const u = cola.shift(); if (vistas.has(u)) continue; vistas.add(u)
  try {
    const r = await get(u); const tx = await r.text()
    const ls = [...new Set(enlaces(r.url, tx))]
    out.paginas[u] = { st: r.status, final: r.url, len: tx.length, titulo: tx.match(/<title>([^<]*)/i)?.[1], texto: tx.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1500), enlaces: ls.filter(l => /resultad|descarg|zip|json|csv|xls|escrut|datos|ftp|congreso/i.test(l)).slice(0, 80) }
    for (const l of ls) if (/resultados\.|29neleccionesgenerales\.es\/(resultados|es\/resultados)|area-de-descargas/i.test(l) && !vistas.has(l) && !/\.(png|jpg|svg|css|ico|woff2?)$/.test(l)) cola.push(l)
    for (const j of ls.filter(l => /\.js(\?|$)/.test(l)).slice(0, 6)) {
      if (out.js[j]) continue
      try { const s = await (await get(j)).text(); out.js[j] = [...new Set([...s.matchAll(/["'`]([^"'`\s]{3,160}\.(?:json|zip|csv|xml)[^"'`\s]{0,40})["'`]/g)].map(m => m[1]))].slice(0, 80).concat([...new Set([...s.matchAll(/["'`](\/?(?:assets|data|datos|api|json|results?|resultados)\/[^"'`\s]{2,120})["'`]/g)].map(m => m[1]))].slice(0, 80)) } catch (e) { out.js[j] = String(e.message) }
    }
  } catch (e) { out.paginas[u] = String(e.message) }
}
for (const f of ['02202307_MUNI.zip', '02202307_MESA.zip', '02201911_MUNI.zip', '02201904_MUNI.zip', '02201606_MUNI.zip', '02201512_MUNI.zip', '02201111_MUNI.zip', '02202611_MUNI.zip', '02202611_MESA.zip']) {
  const u = 'https://infoelectoral.interior.gob.es/estaticos/docxl/apliextr/' + f
  try { const r = await fetch(u, { method: 'HEAD', headers: UA, signal: AbortSignal.timeout(60000) }); out.zips[f] = [r.status, r.headers.get('content-length'), r.headers.get('content-type'), r.headers.get('last-modified')] } catch (e) { out.zips[f] = String(e.message) }
}
writeFileSync(here('../fuentes/sonda-elecciones.json'), JSON.stringify(out, null, 1))
console.log('ok', Object.keys(out.paginas).length)
