// Historia de España, capítulo 1 (prehistoria): yacimientos arqueológicos de España con coordenadas, de Wikidata (CC0),
// con su periodo y cultura según Wikidata, sus figuras de protección (Patrimonio Mundial, BIC) y su artículo de Wikipedia.
// Cada yacimiento se asigna a uno o varios periodos de la prehistoria a partir de esas etiquetas.
// Escribe public/historia/data/yacimientos.json y fuentes/historia-log.json. Si la consulta falla, conserva lo anterior.
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/historia/data'), { recursive: true })
mkdirSync(here('../fuentes'), { recursive: true })

const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)', Accept: 'application/sparql-results+json' }
async function sparql(q) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'format=json&query=' + encodeURIComponent(q), signal: AbortSignal.timeout(120000) })
      if (!r.ok) throw new Error('HTTP ' + r.status)
      const t = (await r.text()).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ')
      return JSON.parse(t).results.bindings
    } catch (e) { if (i === 3) throw e; await new Promise(s => setTimeout(s, 8000 * (i + 1))) }
  }
}
const id = (u) => u?.value?.split('/').pop()
const v = (b, k) => b[k]?.value

// Yacimientos: instancias de «yacimiento arqueológico» (o subclases: cueva con arte, castro, dolmen, poblado…) en España con coordenadas.
// Además, los sitios con periodo o cultura prehistórica aunque su clase sea otra (cuevas, abrigos, menhires).
// Una fila por sitio: las etiquetas se juntan con GROUP_CONCAT para que no se multipliquen las filas.
const CUERPO = (o, e, sur, n) => `
  SERVICE wikibase:box { ?s wdt:P625 ?coord0 . bd:serviceParam wikibase:cornerSouthWest "Point(${o} ${sur})"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(${e} ${n})"^^geo:wktLiteral . }
  ?s wdt:P17 wd:Q29 .
  { ?s wdt:P31/wdt:P279* wd:Q839954 } UNION { ?s wdt:P2348 [] } UNION { ?s wdt:P2596 [] }
  OPTIONAL { ?s wdt:P31 ?tipo . ?tipo rdfs:label ?tipoL . FILTER(LANG(?tipoL) = "es") }
  OPTIONAL { ?s wdt:P2348 ?per . ?per rdfs:label ?perL . FILTER(LANG(?perL) = "es") }
  OPTIONAL { ?s wdt:P2596 ?cul . ?cul rdfs:label ?culL . FILTER(LANG(?culL) IN ("es", "en")) }
  OPTIONAL { ?s wdt:P1435 ?prot . ?prot rdfs:label ?protL . FILTER(LANG(?protL) = "es") }
  OPTIONAL { ?s wdt:P571 ?ini0 }
  OPTIONAL { ?art0 schema:about ?s ; schema:isPartOf <https://es.wikipedia.org/> }
  OPTIONAL { ?s rdfs:label ?es . FILTER(LANG(?es) = "es") }
  OPTIONAL { ?s rdfs:label ?en . FILTER(LANG(?en) = "en") }
} GROUP BY ?s`
const SEL = `SELECT ?s (SAMPLE(?coord0) AS ?coord) (SAMPLE(COALESCE(?es, ?en)) AS ?sLabel) (GROUP_CONCAT(DISTINCT ?tipoL; separator="|") AS ?tipoLabel)
  (GROUP_CONCAT(DISTINCT ?perL; separator="|") AS ?perLabel) (GROUP_CONCAT(DISTINCT ?culL; separator="|") AS ?culLabel)
  (GROUP_CONCAT(DISTINCT ?protL; separator="|") AS ?protLabel) (SAMPLE(?art0) AS ?art) (MIN(?ini0) AS ?ini) WHERE {`
// Se pide por casillas de 2° × 2° (y Baleares y Canarias aparte) para que ninguna consulta pase del minuto de Wikidata.
// En cada casilla: lo que Wikidata clasifica como yacimiento arqueológico (Q839954 y subclases: cuevas con arte, castros,
// dólmenes…) y cualquier lugar con periodo (P2348) o cultura arqueológica (P2596).
const CASILLAS = []
for (let o = -10; o < 4; o += 2) for (let sur = 35.8; sur < 44; sur += 2) CASILLAS.push([o, o + 2, sur, +(sur + 2).toFixed(1)])
CASILLAS.push([-18.5, -13.2, 27.5, 29.5], [-2, 4.5, 38.5, 40.2])
const CONSULTAS = CASILLAS.map(c => SEL + CUERPO(...c))

// Periodos: se reconocen por la etiqueta (en español o inglés) de periodo, cultura, tipo o nombre.
export const PERIODOS = [
  { id: 'pinf', re: /paleol[ií]tico inferior|lower palaeolithic|lower paleolithic|achelense|acheulean|olduvayense|oldowan|homo antecessor/i },
  { id: 'pmed', re: /paleol[ií]tico medio|middle palaeolithic|middle paleolithic|musteriense|mousterian|neandert/i },
  { id: 'psup', re: /paleol[ií]tico superior|upper palaeolithic|upper paleolithic|auriñaciense|aurignacian|gravetiense|gravettian|solutrense|solutrean|magdaleniense|magdalenian|arte paleol[ií]tico|paleolithic art|paleolithic cave art|arte rupestre paleol/i },
  { id: 'meso', re: /mesol[ií]tico|mesolithic|epipaleol[ií]tico|epipaleolithic|aziliense|azilian|asturiense/i },
  { id: 'neo', re: /neol[ií]tico|neolithic|t[uú]mulo|cardial|arte (rupestre )?levantino|levantine|arte esquem[aá]tico|schematic|dolmen|megal[ií]t|menhir|sepulcro de corredor|almeriense/i },
  { id: 'cobre', re: /calcol[ií]tico|chalcolithic|edad del cobre|copper age|campaniforme|bell beaker|los millares/i },
  { id: 'bronce', re: /edad del bronce|bronze age|cr[oó]mlech|arg[aá]ric|el argar|talay[oó]t|talaiot|motilla|bronce final|bronce medio|bronce antiguo|cogotas|tartessos|tart[eé]sic|naveta|taula/i },
  { id: 'hierro', re: /edad del hierro|iron age|cr[oó]mlech|castro|castre[ñn]|celt[ií]ber|celtiberian|celta|celtic|ib[eé]ric|iberian|ibero|vet[oó]n|vaccei|vacceo|oppidum|verraco|tartesic|hallstatt|la t[eè]ne/i },
]
const ORDEN = PERIODOS.map(p => p.id)

let filas = [], fallos = 0
for (const q of CONSULTAS) { try { filas.push(...await sparql(q)) } catch (e) { fallos++; console.warn('casilla fallida:', e.message) } await new Promise(s => setTimeout(s, 1500)) }
try { if (fallos > CONSULTAS.length / 3) throw new Error(`${fallos} casillas fallidas`) } catch (e) {
  console.error('Wikidata no responde:', e.message)
  writeFileSync(here('../fuentes/historia-log.json'), JSON.stringify({ fecha: new Date().toISOString(), error: String(e.message) }, null, 1))
  if (existsSync(here('../public/historia/data/yacimientos.json'))) process.exit(0)
  process.exit(1)
}

const por = new Map()
for (const b of filas) {
  const k = id(b.s)
  const m = v(b, 'coord')?.match(/Point\(([-\d.]+) ([-\d.]+)\)/)
  if (!m) continue
  const lon = +m[1], lat = +m[2]
  if (lat < 27 || lat > 44.5 || lon < -18.5 || lon > 4.6) continue
  if (!v(b, 'sLabel')) continue
  if (!por.has(k)) por.set(k, { id: k, n: v(b, 'sLabel'), lat: +lat.toFixed(4), lon: +lon.toFixed(4), tipos: new Set(), per: new Set(), cul: new Set(), prot: new Set(), art: null, ini: null })
  const o = por.get(k)
  for (const [c, s] of [['tipoLabel', o.tipos], ['perLabel', o.per], ['culLabel', o.cul], ['protLabel', o.prot]]) for (const x of (v(b, c) ?? '').split('|')) if (x && !/^Q\d+$/.test(x)) s.add(x)
  if (v(b, 'art')) o.art = decodeURIComponent(v(b, 'art').split('/wiki/')[1] ?? '') || null
  if (v(b, 'ini')) o.ini = v(b, 'ini')
}

// Yacimientos clave de cada periodo, para destacarlos en el mapa y en el texto. Se buscan por el título de su artículo en la
// Wikipedia en español; su periodo es una clasificación editorial según la bibliografía general (Wikidata a veces solo
// apunta las fases más recientes de un yacimiento, como en Atapuerca). Los que no aparezcan se anotan en el log.
const CLAVE = {
  'Yacimientos de la sierra de Atapuerca': ['pinf', 'pmed', 'psup'], 'Venta Micena': ['pinf'], 'Barranco León': ['pinf'], 'Yacimientos de Torralba y Ambrona': ['pinf'],
  'Abric Romaní': ['pmed'], 'Cueva de El Sidrón': ['pmed'], 'Cueva de los Aviones': ['pmed'], 'Cueva de Ardales': ['pmed', 'psup'],
  'Cueva de Altamira': ['psup'], 'Cueva de Tito Bustillo': ['psup'], 'Cueva de El Castillo': ['pmed', 'psup'], 'Siega Verde': ['psup'], 'Cueva de la Pileta': ['psup'], 'Cueva de Nerja': ['psup', 'neo'], 'Cueva de Ekain': ['psup'], 'Cueva del Parpalló': ['psup'],
  'Cueva de Santimamiñe': ['psup', 'meso'], 'Cueva de la Vaquera': ['neo'], 'Barranc de la Valltorta': ['meso', 'neo'], 'Cova dels Cavalls': ['meso', 'neo'], 'Abrigo de Minateda': ['meso', 'neo'], 'Roca dels Moros': ['meso', 'neo'],
  'Dolmen de Menga': ['neo'], 'Dolmen de Viera': ['neo', 'cobre'], 'La Draga': ['neo'], "Cova de l'Or": ['neo'], 'Cueva de los Murciélagos (Albuñol)': ['neo'], 'Dolmen de Soto': ['cobre'], 'Dolmen de Dombate': ['neo'],
  'Los Millares': ['cobre'], 'Yacimiento de Valencina de la Concepción': ['cobre'], 'Tholos de El Romeral': ['cobre'], 'Camino de las Yeseras': ['cobre'],
  'El Argar': ['bronce'], 'La Bastida (Totana)': ['bronce'], 'La Bastida de Totana': ['bronce'], 'Motilla del Azuer': ['bronce'], 'Naveta des Tudons': ['bronce'], 'Talatí de Dalt': ['bronce', 'hierro'], 'Castellón Alto': ['bronce'], 'Peñalosa': ['bronce'],
  // Variantes de título: se queda la primera que exista.
  'Sierra de Atapuerca': ['pinf', 'pmed', 'psup'], 'Gran Dolina': ['pinf'], 'Sima de los Huesos': ['pinf'], 'Barranco de la Valltorta': ['meso', 'neo'], 'Cueva de los Caballos (Tírig)': ['meso', 'neo'],
  'Abrigo Grande de Minateda': ['meso', 'neo'], 'Roca de los Moros': ['meso', 'neo'], 'Cingle de la Mola Remigia': ['meso', 'neo'], 'Cueva de la Cocina': ['meso'], 'Cueva de los Murciélagos de Albuñol': ['neo'], 'La Draga (Bañolas)': ['neo'],
  'Valencina de la Concepción': ['cobre'], 'La Bastida': ['bronce'], 'Peñalosa (yacimiento)': ['bronce'], 'Castro de Santa Tecla': ['hierro'], 'El Turuñuelo': ['hierro'], 'Yacimiento de Casas del Turuñuelo': ['hierro'], 'Lucentum': ['hierro'], 'Cueva de Chaves': ['neo'], 'El Collado (Oliva)': ['meso'],
  'Ullastret': ['hierro'], 'Numancia': ['hierro'], 'Monte de Santa Trega': ['hierro'], 'Cancho Roano': ['hierro'], 'Casas del Turuñuelo': ['hierro'], 'Castro de Baroña': ['hierro'], 'Las Cogotas': ['bronce', 'hierro'], 'Tossal de Manises': ['hierro'], 'Castro de Coaña': ['hierro'], 'Puente Tablas': ['hierro'], 'Cerro de los Santos': ['hierro'],
}
let clave = []
try {
  clave = await sparql(`SELECT ?t ?s ?coord ?sLabel WHERE { VALUES ?t { ${Object.keys(CLAVE).map(t => JSON.stringify(t) + '@es').join(' ')} }
    ?art schema:name ?t ; schema:isPartOf <https://es.wikipedia.org/> ; schema:about ?s . ?s wdt:P625 ?coord .
    SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". } }`)
} catch (e) { console.warn('destacados:', e.message) }
const destacados = new Map()
for (const b of clave) {
  const m = v(b, 'coord')?.match(/Point\(([-\d.]+) ([-\d.]+)\)/); if (!m || destacados.has(v(b, 't'))) continue
  destacados.set(v(b, 't'), { id: id(b.s), n: v(b, 'sLabel'), lat: +(+m[2]).toFixed(4), lon: +(+m[1]).toFixed(4), p: CLAVE[v(b, 't')], w: v(b, 't').replace(/ /g, '_') })
}

const yac = []
for (const o of por.values()) {
  if (/^Q\d+$/.test(o.n)) continue
  // El nombre solo cuenta si dice el tipo de monumento sin dudas («Dolmen de…», «Castro de…»): «Castro Urdiales» no es un castro.
  const nombre = /^(dolmen|menhir|talai?[oó]t|naveta|castro d[eo]|castro del|oppidum|poblado ib[eé]rico|necr[oó]polis ib[eé]rica|sepulcro megal)/i.test(o.n) ? o.n : ''
  const texto = [...o.per, ...o.cul, ...o.tipos, nombre].join(' · ')
  // El año de inicio, si es anterior a -50, también sitúa el yacimiento.
  const anio = o.ini ? parseInt(o.ini, 10) * (o.ini.startsWith('-') ? 1 : 1) : null
  const ps = PERIODOS.filter(p => p.re.test(texto)).map(p => p.id)
  if (anio != null && anio < -50) {
    const a = anio
    const p = a < -300000 ? 'pinf' : a < -45000 ? 'pmed' : a < -10000 ? 'psup' : a < -5500 ? 'meso' : a < -3000 ? 'neo' : a < -2200 ? 'cobre' : a < -800 ? 'bronce' : 'hierro'
    if (!ps.includes(p)) ps.push(p)
  }
  // Sin periodo prehistórico reconocible: fuera (romanos, medievales…), salvo que Wikidata no diga nada y sea arte rupestre.
  if (!ps.length) continue
  const prot = [...o.prot]
  const pm = prot.some(p => /patrimonio (de la humanidad|mundial)|world heritage/i.test(p))
  const bic = prot.some(p => /bien de inter[eé]s cultural|bic\b/i.test(p))
  yac.push({ id: o.id, n: o.n, lat: o.lat, lon: o.lon, p: ps.sort((a, b) => ORDEN.indexOf(a) - ORDEN.indexOf(b)), t: [...o.tipos].slice(0, 2), c: [...o.cul].slice(0, 2), pm: pm || undefined, bic: bic || undefined, w: o.art || undefined })
}
for (const d of destacados.values()) {
  const y = yac.find(y => y.id === d.id)
  if (y) { y.p = d.p; y.d = true; y.w ??= d.w } else yac.push({ ...d, t: [], c: [], d: true })
}
yac.sort((a, b) => a.n.localeCompare(b.n, 'es'))
const cuenta = Object.fromEntries(ORDEN.map(p => [p, yac.filter(y => y.p.includes(p)).length]))
writeFileSync(here('../public/historia/data/yacimientos.json'), JSON.stringify({ generado: new Date().toISOString().slice(0, 10), fuente: 'Wikidata (CC0)', total: yac.length, cuenta, yacimientos: yac }))
// Resumen para la portada: total y cuántos por periodo (en orden)
const RES = here('../src/resumen.json'), res = JSON.parse(readFileSync(RES, 'utf8'))
res.historia = { total: yac.length, periodos: ORDEN.length, cuenta: ORDEN.map(p => cuenta[p]), pm: yac.filter(y => y.pm).length }
writeFileSync(RES, JSON.stringify(res, null, 1) + '\n')
const sinPer = [...por.values()].filter(o => !yac.some(y => y.id === o.id))
writeFileSync(here('../fuentes/historia-log.json'), JSON.stringify({ fecha: new Date().toISOString(), casillas: CONSULTAS.length, fallos, filas: filas.length, sitios: por.size, prehistoricos: yac.length, cuenta,
  clavesSinEncontrar: Object.keys(CLAVE).filter(t => !destacados.has(t)), muestraDescartados: sinPer.slice(0, 80).map(o => `${o.n} | ${[...o.tipos].join(',')} | ${[...o.per].join(',')} | ${[...o.cul].join(',')}`),
  tiposFrecuentes: Object.entries([...por.values()].flatMap(o => [...o.tipos]).reduce((a, t) => (a[t] = (a[t] ?? 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 40),
  periodosFrecuentes: Object.entries([...por.values()].flatMap(o => [...o.per, ...o.cul]).reduce((a, t) => (a[t] = (a[t] ?? 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 60) }, null, 1))
console.log('ok', yac.length, cuenta)
