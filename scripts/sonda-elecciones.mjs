// Sonda de Elecciones (5): guarda el wikitexto de los artículos de generales para escribir el lector. Escribe fuentes/wiki-eg/*.txt.
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../fuentes/wiki-eg'), { recursive: true })
const T = { 2026: '2026', 2023: '2023', '2019N': 'noviembre de 2019', '2019A': 'abril de 2019', 2016: '2016', 2015: '2015', 2011: '2011', 2008: '2008', 2004: '2004', 2000: '2000', 1996: '1996', 1993: '1993', 1989: '1989', 1986: '1986', 1982: '1982', 1979: '1979', 1977: '1977' }
const log = {}
for (const [k, t] of Object.entries(T)) {
  try {
    const r = await fetch('https://es.wikipedia.org/w/index.php?action=raw&title=' + encodeURIComponent('Elecciones generales de España de ' + t), { headers: { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }, signal: AbortSignal.timeout(60000) })
    const x = await r.text(); log[k] = [r.status, x.length]; if (r.ok) writeFileSync(here(`../fuentes/wiki-eg/${k}.txt`), x)
  } catch (e) { log[k] = String(e.message) }
  await new Promise(r => setTimeout(r, 1500))
}
try { const r = await fetch('https://resultados.29neleccionesgenerales.es/', { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' } }); log.interior = r.status } catch (e) { log.interior = String(e.message) }
writeFileSync(here('../fuentes/wiki-eg/log.json'), JSON.stringify(log, null, 1))
console.log(log)
