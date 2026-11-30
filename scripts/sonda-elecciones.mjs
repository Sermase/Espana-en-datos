// Sonda de Elecciones (2): cómo pide sus datos la web de resultados del 29-N. Escribe fuentes/sonda-elecciones2.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', accept: 'text/html,application/json,*/*', 'accept-language': 'es-ES,es;q=0.9' }
const B = 'https://resultados.29neleccionesgenerales.es'
const get = (u, t = 60) => fetch(u, { headers: UA, signal: AbortSignal.timeout(t * 1000) })
const out = { trozos: {}, env: null, pruebas: {} }
await new Promise(r => setTimeout(r, 90000))
const html = await (await get(B + '/')).text()
out.html = html.slice(0, 3000)
const js = html.match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0] ?? 'assets/index-CsUxc12z.js'
const s = await (await get(B + '/' + js)).text()
const ctx = (re, n = 12, w = 260) => [...s.matchAll(re)].slice(0, n).map(m => s.slice(Math.max(0, m.index - w), m.index + w))
out.trozos.current = ctx(/current\.json/g)
out.trozos.rM = ctx(/\brM\s*=/g, 4)
out.trozos.base = ctx(/VITE_[A-Z_]+/g, 20, 120)
out.trozos.http = [...new Set([...s.matchAll(/https?:\/\/[a-z0-9.\-]+[^"'`\s)]{0,80}/gi)].map(m => m[0]))].filter(u => !/w3\.org|reactjs|github|mozilla|npm|schema|example|fb\.me|tc39/.test(u)).slice(0, 60)
out.trozos.fetch = ctx(/fetch\(/g, 10, 200)
out.env = s.match(/\{[^{}]*VITE_[A-Z_]+[^{}]*\}/)?.[0]?.slice(0, 2000)
const tryJ = async (u) => { try { const r = await get(u); const t = await r.text(); out.pruebas[u] = [r.status, r.headers.get('content-type'), t.slice(0, 1500)] } catch (e) { out.pruebas[u] = String(e.message) } }
for (const k of ['Elecciones_generales_de_España_de_2026', 'Elecciones_generales_de_España_de_2023']) { try { const r = await fetch('https://es.wikipedia.org/w/index.php?action=raw&title=' + encodeURIComponent(k), { headers: { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' } }); const t = await r.text(); out.wiki = out.wiki || {}; out.wiki[k] = [r.status, t.length, t.slice(0, 200), [...t.matchAll(/\n==+[^=\n]+==+/g)].map(m => m[0].trim()), t.slice(t.search(/Resultados/i), t.search(/Resultados/i) + 6000)] } catch (e) { (out.wiki = out.wiki || {})[k] = String(e.message) } }
writeFileSync(here('../fuentes/sonda-elecciones2.json'), JSON.stringify(out, null, 1))
console.log('ok')
