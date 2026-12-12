// Sonda: dónde publica el INE los ficheros de nombres (recién nacidos, por década, por provincia). Diciembre de 2026.
// Solo con [sonda]. Escribe fuentes/sonda-nombres.json: estado de cada página y enlaces a .xls/.xlsx/.csv que contiene.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const out = { fecha: new Date().toISOString(), paginas: {} }
const P = ['https://www.ine.es/uc/vPHgh7bV', 'https://www.ine.es/daco/daco42/nombyapel/nombyapel.htm', 'https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177009&menu=resultados&idp=1254734710990', 'https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177009&menu=ultiDatos&idp=1254734710990']
for (const u of P) {
  try {
    const r = await fetch(u, { headers: { 'user-agent': 'espana-en-datos (GitHub Actions)' }, redirect: 'follow', signal: AbortSignal.timeout(60000) })
    const t = await r.text()
    const enl = [...new Set([...t.matchAll(/href="([^"]+\.(?:xlsx?|csv|zip)[^"]*)"/gi)].map(m => new URL(m[1], r.url).href))]
    out.paginas[u] = { status: r.status, final: r.url, n: t.length, enlaces: enl.slice(0, 60), nombres: [...t.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([^<]{0,80}(?:nombre|Nombre|recién)[^<]{0,80})<\/a>/g)].map(m => [new URL(m[1], r.url).href, m[2].trim()]).slice(0, 40) }
  } catch (e) { out.paginas[u] = String(e.message) }
}
writeFileSync(here('../fuentes/sonda-nombres.json'), JSON.stringify(out, null, 1))
console.log('Sonda nombres:', Object.entries(out.paginas).map(([k, v]) => `${k.slice(0, 50)}: ${v.status ?? v} ${v.enlaces?.length ?? ''}`).join(' · '))
