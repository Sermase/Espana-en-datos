// Sonda de Elecciones (2): cómo pide sus datos la web de resultados del 29-N. Escribe fuentes/sonda-elecciones2.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36' }
const B = 'https://resultados.29neleccionesgenerales.es'
const get = (u, t = 60) => fetch(u, { headers: UA, signal: AbortSignal.timeout(t * 1000) })
const out = { trozos: {}, env: null, pruebas: {} }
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
for (const p of ['/current.json', '/data/current.json', '/json/current.json', '/api/current.json', '/resultados/current.json', '/maps/manifest.json', '/locales/es/translation.json', '/config.json', '/data/config.json']) await tryJ(B + p)
writeFileSync(here('../fuentes/sonda-elecciones2.json'), JSON.stringify(out, null, 1))
console.log('ok')
