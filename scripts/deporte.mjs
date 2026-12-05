// Deporte: las medallas de España en cada Juegos Olímpicos (Wikipedia en inglés, «Spain at the Olympics», CC BY-SA 4.0;
// una fila solo vale si oro + plata + bronce = total), los estadios con su aforo (Wikidata, CC0) y el empleo en el deporte
// (Eurostat sprt_emp_sex). Escribe public/deporte/data/deporte.json, resumen.deporte y fuentes/deporte-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/deporte/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [] }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
async function get(u, t = 180) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(t * 1000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json() }
    catch (e) { if (i === 2) throw e; await espera(5000 * (i + 1)) }
  }
}
const EST = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
const TOTALES = ['TOTAL', 'T', 'TOT_SEC', 'TOT', 'ALL', 'POP', 'TOT_ALL', 'Y_GE15']
/** Descarga y deja solo las filas «total» en las dimensiones que no se piden (las de `libres` se dejan sueltas). */
async function est(nombre, code, q = '', libres = []) {
  const d = await get(`${EST}${code}?lang=en&${q}`)
  const ids = d.id, cats = ids.map(k => Object.keys(d.dimension[k].category.index)), size = d.size
  const fijo = {}
  ids.forEach((k, j) => { if (k === 'geo' || k === 'time' || libres.includes(k) || cats[j].length === 1) return; fijo[k] = cats[j].find(c => TOTALES.includes(c)) ?? cats[j][0] })
  const filas = []
  for (const [k, v] of Object.entries(d.value ?? {})) { let i = +k; const f = { v }; for (let j = ids.length - 1; j >= 0; j--) { f[ids[j]] = cats[j][i % size[j]]; i = Math.floor(i / size[j]) } if (Object.entries(fijo).every(([a, b]) => f[a] === b)) filas.push(f) }
  const etiquetas = Object.fromEntries(ids.map(k => [k, d.dimension[k].category.label]))
  log[nombre] = { filas: filas.length, fijo, dims: Object.fromEntries(ids.filter(k => k !== 'time' && k !== 'geo').map(k => [k, cats[ids.indexOf(k)].slice(0, 40)])) }
  return { filas, etiquetas }
}
const r1 = (v) => v == null ? null : Math.round(v * 10) / 10
const añosDe = (filas, desde = 2000) => [...new Set(filas.map(f => f.time))].filter(a => +a >= desde).sort()
const serie = (filas, años, red = r1) => años.map(a => red(filas.find(x => x.time === a)?.v ?? null))
const datos = { fecha: new Date().toISOString().slice(0, 10) }
const PAIS = { EU27_2020: 'UE', BE: 'Bélgica', BG: 'Bulgaria', CZ: 'Chequia', DK: 'Dinamarca', DE: 'Alemania', EE: 'Estonia', IE: 'Irlanda', EL: 'Grecia', ES: 'España', FR: 'Francia', HR: 'Croacia', IT: 'Italia', CY: 'Chipre', LV: 'Letonia', LT: 'Lituania', LU: 'Luxemburgo', HU: 'Hungría', MT: 'Malta', NL: 'Países Bajos', AT: 'Austria', PL: 'Polonia', PT: 'Portugal', RO: 'Rumanía', SI: 'Eslovenia', SK: 'Eslovaquia', FI: 'Finlandia', SE: 'Suecia', NO: 'Noruega' }
const NUTS = { ES11: 'Galicia', ES12: 'Asturias', ES13: 'Cantabria', ES21: 'País Vasco', ES22: 'Navarra', ES23: 'La Rioja', ES24: 'Aragón', ES30: 'Madrid', ES41: 'Castilla y León', ES42: 'Castilla-La Mancha', ES43: 'Extremadura', ES51: 'Cataluña', ES52: 'C. Valenciana', ES53: 'Illes Balears', ES61: 'Andalucía', ES62: 'Murcia', ES63: 'Ceuta', ES64: 'Melilla', ES70: 'Canarias' }
const porPais = (filas, años) => Object.fromEntries(Object.keys(PAIS).map(g => [g, serie(filas.filter(f => f.geo === g), años)]).filter(([, s]) => s.some(v => v != null)))

// 1) Medallas por Juegos
try {
  const r = await fetch('https://en.wikipedia.org/w/index.php?action=raw&title=Spain_at_the_Olympics', { headers: UA, signal: AbortSignal.timeout(60000) })
  const t = await r.text()
  log.raw = t.slice(Math.max(0, t.search(/Medals by Summer Games/i) - 100), t.search(/Medals by Summer Games/i) + 3500)
  // Plantillas {{Medals table country …}}: rowN_games = {{GamesName|SOG|1992}}, rowN_athletes, rowN_gold, rowN_silver, rowN_bronze
  const juegos = { verano: [], invierno: [] }
  const SEDE = { 1900: 'París', 1920: 'Amberes', 1924: 'París', 1928: 'Ámsterdam', 1932: 'Los Ángeles', 1948: 'Londres', 1952: 'Helsinki', 1956: 'Melbourne', 1960: 'Roma', 1964: 'Tokio', 1968: 'México', 1972: 'Múnich', 1976: 'Montreal', 1980: 'Moscú', 1984: 'Los Ángeles', 1988: 'Seúl', 1992: 'Barcelona', 1996: 'Atlanta', 2000: 'Sídney', 2004: 'Atenas', 2008: 'Pekín', 2012: 'Londres', 2016: 'Río de Janeiro', 2020: 'Tokio', 2024: 'París', 2028: 'Los Ángeles' }
  const campo = (blk, n, k) => blk.match(new RegExp(`row${n}_${k}\\s*=\\s*([^|\\n}]*)`))?.[1]?.trim()
  for (const m of t.matchAll(/\{\{\s*Medals table country([\s\S]*?)\n\}\}/gi)) {
    const blk = m[1], tipo = /season\s*=\s*winter/i.test(blk) ? 'invierno' : 'verano'
    for (const r of blk.matchAll(/row(\d+)_games\s*=\s*\{\{GamesName\|(\w+)\|(\d{4})/g)) {
      const n = r[1], año = +r[3], o = campo(blk, n, 'gold'); if (o == null || o === '') continue
      juegos[tipo].push({ año, sede: tipo === 'verano' ? SEDE[año] ?? null : null, deportistas: +(campo(blk, n, 'athletes') ?? '') || null, oro: +o || 0, plata: +(campo(blk, n, 'silver') ?? 0) || 0, bronce: +(campo(blk, n, 'bronze') ?? 0) || 0 })
    }
  }
  for (const k of Object.keys(juegos)) { const v = new Map(); for (const j of juegos[k]) if (!v.has(j.año)) v.set(j.año, j); juegos[k] = [...v.values()].sort((a, b) => a.año - b.año) }
  datos.medallas = juegos
  log.medallas = { verano: juegos.verano.length, invierno: juegos.invierno.length, ejemplo: juegos.verano.slice(-3) }
  // medallas por deporte: plantilla con rowN_sport (o tabla); se guarda el texto para revisar si no sale
  const deportes = []
  for (const m of t.matchAll(/\{\{\s*Medals table (?:sport|by sport)([\s\S]*?)\n\}\}/gi)) {
    const blk = m[1]
    for (const r of blk.matchAll(/row(\d+)_sport\s*=\s*([^|\n]*?(?:\{\{[^}]*\}\})?[^|\n]*)\s*\|/g)) {
      const n = r[1], nom = r[2].replace(/\{\{[^|}]*\|([^|}]*)[^}]*\}\}/, '$1').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/, '$1').trim()
      const o = campo(blk, n, 'gold'); if (o == null) continue
      deportes.push({ n: nom, oro: +o || 0, plata: +(campo(blk, n, 'silver') ?? 0) || 0, bronce: +(campo(blk, n, 'bronze') ?? 0) || 0 })
    }
  }
  // Formato actual: «=== Medals by summer sport ===» con {{Medals table | gold_N | silver_N | bronze_N | name_N = {{GamesSport|Sailing|...}}}}
  if (!deportes.length) {
    const i = t.search(/=+\s*Medals by summer sport\s*=+/i)
    const blk = i >= 0 ? (t.slice(i).match(/\{\{\s*Medals table\b([\s\S]*?)\n\s*\}\}/)?.[1] ?? '') : ''
    const ES = { Sailing: 'Vela', Canoeing: 'Piragüismo', Cycling: 'Ciclismo', Athletics: 'Atletismo', Gymnastics: 'Gimnasia', Judo: 'Judo', Tennis: 'Tenis', Swimming: 'Natación', Taekwondo: 'Taekwondo', 'Field hockey': 'Hockey hierba', Football: 'Fútbol', Basketball: 'Baloncesto', Handball: 'Balonmano', 'Water polo': 'Waterpolo', Boxing: 'Boxeo', Rowing: 'Remo', Shooting: 'Tiro', Equestrian: 'Hípica', Wrestling: 'Lucha', 'Artistic swimming': 'Natación artística', 'Synchronized swimming': 'Natación sincronizada', Diving: 'Saltos', Triathlon: 'Triatlón', Golf: 'Golf', Fencing: 'Esgrima', 'Beach volleyball': 'Vóley playa', Volleyball: 'Voleibol', 'Sport climbing': 'Escalada', Climbing: 'Escalada', Skateboarding: 'Skate', Surfing: 'Surf', Breaking: 'Breaking', 'Table tennis': 'Tenis de mesa', Badminton: 'Bádminton', Archery: 'Tiro con arco', Weightlifting: 'Halterofilia', 'Modern pentathlon': 'Pentatlón moderno', 'Jeu de paume': 'Jeu de paume', 'Pelota': 'Pelota vasca', Polo: 'Polo', 'Basque pelota': 'Pelota vasca', Aquatics: 'Natación y saltos', 'Marathon swimming': 'Natación en aguas abiertas', Rugby: 'Rugby', 'Rugby sevens': 'Rugby 7', Softball: 'Sóftbol', Baseball: 'Béisbol', Karate: 'Kárate' }
    for (const m of blk.matchAll(/gold_(\d+)\s*=\s*(\d+)/g)) {
      const n = m[1], g = (k) => +(blk.match(new RegExp(`${k}_${n}\\s*=\\s*(\\d+)`))?.[1] ?? 0)
      const raw = blk.match(new RegExp(`name_${n}\\s*=\\s*(\\{\\{[^}]*\\}\\}|[^|\\n]*)`))?.[1] ?? ''
      const en = raw.replace(/\{\{\s*GamesSport\s*\|\s*([^|}]*)[^}]*\}\}/i, '$1').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').trim()
      if (!en || /total/i.test(en)) continue
      deportes.push({ n: ES[en] ?? en, oro: +m[2], plata: g('silver'), bronce: g('bronze') })
    }
  }
  if (!deportes.length) { log.rawDeporte = [...t.matchAll(/by (?:summer |winter )?sport|\{\{Medals table|medals_by_sport|sport_medals/gi)].slice(0, 8).map(m => t.slice(Math.max(0, m.index - 100), m.index + 1500)); log.largo = t.length }
  datos.deportes = deportes
  log.deportes = deportes.length
} catch (e) { log.avisos.push('medallas: ' + e.message) }
await espera(1000)

// 2) Estadios con aforo (Wikidata)
try {
  const q = `SELECT ?s ?sLabel ?cap ?c ?equipoLabel WHERE { ?s wdt:P31/wdt:P279* wd:Q483110; wdt:P17 wd:Q29; wdt:P1083 ?cap; wdt:P625 ?c. FILTER(?cap >= 5000) OPTIONAL { ?s wdt:P466 ?equipo } SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". } }`
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...UA, accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(120000) })
  const b = (await r.json()).results.bindings
  const m = new Map()
  for (const x of b) {
    const id = x.s.value.split('/').pop(), n = x.sLabel.value; if (/^Q\d+$/.test(n)) continue
    const c = x.c.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/); if (!c) continue
    const cap = Math.round(+x.cap.value), p = m.get(id)
    if (!p) m.set(id, { id, n, cap, lon: +(+c[1]).toFixed(4), lat: +(+c[2]).toFixed(4), equipos: x.equipoLabel?.value && !/^Q\d+$/.test(x.equipoLabel.value) ? [x.equipoLabel.value] : [] })
    else { if (cap > p.cap) p.cap = cap; if (x.equipoLabel?.value && !/^Q\d+$/.test(x.equipoLabel.value) && !p.equipos.includes(x.equipoLabel.value) && p.equipos.length < 3) p.equipos.push(x.equipoLabel.value) }
  }
  datos.estadios = [...m.values()].filter(e => e.lat > 27 && e.lat < 44.5 && e.cap < 120000).sort((a, b) => b.cap - a.cap)
  log.estadios = datos.estadios.length
} catch (e) { log.avisos.push('estadios: ' + e.message) }
await espera(1000)

// 3) Empleo en el deporte, % del empleo total, todos los países
try {
  const { filas } = await est('empleo', 'sprt_emp_sex', 'sex=T&unit=PC_EMP', ['nace_r2', 'isco08'])
  const años = añosDe(filas, 2011)
  datos.empleo = { años, series: porPais(filas.filter(f => (!f.nace_r2 || f.nace_r2 === 'TOTAL') && (!f.isco08 || f.isco08 === 'TOTAL')), años), nombres: PAIS }
} catch (e) { log.avisos.push('empleo: ' + e.message) }

writeFileSync(here('../public/deporte/data/deporte.json'), JSON.stringify(datos))
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const v = datos.medallas?.verano ?? [], iv = datos.medallas?.invierno ?? []
  const sum = (l) => l.reduce((a, j) => a + j.oro + j.plata + j.bronce, 0)
  r.deporte = { medallas: sum(v) + sum(iv), oros: v.reduce((a, j) => a + j.oro, 0) + iv.reduce((a, j) => a + j.oro, 0), ultimos: v.at(-1) ? [v.at(-1).año, v.at(-1).oro + v.at(-1).plata + v.at(-1).bronce] : null, serie: v.slice(-14).map(j => [j.oro, j.plata, j.bronce]) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/deporte-log.json'), JSON.stringify(log, null, 1))
console.log('deporte', log.medallas, log.estadios, log.avisos)
