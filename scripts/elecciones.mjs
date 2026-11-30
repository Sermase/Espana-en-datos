// Elecciones generales: resultados del Congreso desde Wikipedia (que recoge el escrutinio del Ministerio del Interior).
// La web oficial de resultados y el portal Infoelectoral no admiten descargas automáticas; Wikipedia (CC BY-SA 4.0) sí.
// Todas las generales desde 1977, con la tabla nacional completa de cada una (debe sumar 350 escaños).
// Escribe public/elecciones/data/elecciones.json, resumen.elecciones y fuentes/elecciones-log.json.
// Para probar sin red: ELEC_LOCAL=fuentes/wiki-eg node scripts/elecciones.mjs (lee <clave>.txt de esa carpeta).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const ULTIMA = '2026'
const AÑOS = { 1977: '1977', 1979: '1979', 1982: '1982', 1986: '1986', 1989: '1989', 1993: '1993', 1996: '1996', 2000: '2000', 2004: '2004', 2008: '2008', 2011: '2011', 2015: '2015', 2016: '2016', '2019A': 'abril de 2019', '2019N': 'noviembre de 2019', 2023: '2023', 2026: '2026' }
const FECHA = { 1977: '1977-06-15', 1979: '1979-03-01', 1982: '1982-10-28', 1986: '1986-06-22', 1989: '1989-10-29', 1993: '1993-06-06', 1996: '1996-03-03', 2000: '2000-03-12', 2004: '2004-03-14', 2008: '2008-03-09', 2011: '2011-11-20', 2015: '2015-12-20', 2016: '2016-06-26', '2019A': '2019-04-28', '2019N': '2019-11-10', 2023: '2023-07-23', 2026: '2026-11-29' }
const log = { avisos: [], años: {} }

async function wikitexto(clave) {
  if (process.env.ELEC_LOCAL) return readFileSync(here('../' + process.env.ELEC_LOCAL + '/' + clave + '.txt'), 'utf8')
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch('https://es.wikipedia.org/w/index.php?action=raw&title=' + encodeURIComponent('Elecciones generales de España de ' + AÑOS[clave]), { headers: UA, signal: AbortSignal.timeout(60000) })
      if (r.ok) return await r.text()
      log.avisos.push(`${clave}: HTTP ${r.status}`)
    } catch (e) { log.avisos.push(`${clave}: ${e.message}`) }
    await new Promise(r => setTimeout(r, 4000))
  }
  return null
}

// Limpieza de wikitexto
const num = (s) => { const t = String(s ?? '').replace(/\{\{\s*(?:esd|nts)\s*\}\}/gi, '').replace(/\{\{\s*nts\s*\|\s*([\d.,]+)\s*\}\}/gi, '$1').replace(/<[^>]+>/g, ''); const m = t.match(/\d[\d.,\s]*/); return m ? +m[0].replace(/[.,\s]/g, '') : null }
const dec = (s) => { const m = String(s ?? '').match(/-?\d+(?:[.,]\d+)?/); return m ? +m[0].replace(',', '.') : null }
const enlace = (s) => { const m = String(s).match(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/); return m ? { destino: m[1].trim(), texto: (m[2] ?? m[1]).trim() } : { destino: '', texto: String(s).replace(/<[^>]+>|'''?/g, '').trim() } }
const seccion = (t, titulo) => { const i = t.search(new RegExp('\\n=+\\s*' + titulo + '\\s*=+')); if (i < 0) return ''; const r = t.slice(i + 1); const nivel = r.match(/^=+/)[0].length; const fin = r.slice(3).search(new RegExp('\\n={2,' + nivel + '}[^=]')); return fin < 0 ? r : r.slice(0, fin + 3) }

// Siglas cortas por artículo enlazado (configuración de nombres, no datos)
const SIGLAS = [[/^Unión de Centro Democrático/, 'UCD'], [/^Alianza Popular/, 'AP'], [/^Coalición Popular/, 'CP'], [/Partido Comunista de España/, 'PCE'], [/Centro Democrático y Social/, 'CDS'], [/Convergència i Unió/, 'CiU'], [/^Izquierda Unida/, 'IU'], [/Unión Progreso y Democracia/, 'UPyD'], [/^Amaiur/, 'Amaiur'], [/^Herri Batasuna/, 'HB'], [/^Eusko Alkartasuna/, 'EA'], [/Euskadiko Ezkerra/, 'EE'], [/^Partido Andalucista|Partido Socialista de Andalucía/, 'PA'], [/^En Comú Podem/, 'ECP'], [/Candidatura d'Unitat Popular/, 'CUP'], [/^Unidos Podemos|^Unidas Podemos/, 'UP'], [/^Más País/, 'Más País'], [/^Partido Popular/, 'PP'], [/Socialista Obrero|Grupo Parlamentario Socialista/, 'PSOE'], [/^Vox/, 'Vox'], [/Esquerra Republicana/, 'ERC'], [/^Frente Amplio/, 'FA'], [/Euskal Herria Bildu/, 'EH Bildu'], [/^Junts|Junts per Catalunya/, 'Junts'], [/Adelante Andaluc/, 'Adelante Andalucía'], [/Compromís/, 'Compromís'], [/Bloque Nacionalista Galego/, 'BNG'], [/Nacionalista Vasco/, 'PNV'], [/^Coalición Canaria/, 'CC'], [/Unión del Pueblo Navarro/, 'UPN'], [/Se Acabó la Fiesta/, 'SALF'], [/^Podemos/, 'Podemos'], [/^Frente Obrero/, 'Frente Obrero'], [/Animalista/, 'PACMA'], [/Unidad del Pueblo Canario/, 'UPC'], [/^Sumar/, 'Sumar'], [/Ciudadanos/, 'Cs'], [/Más País/, 'Más País'], [/Teruel Existe/, 'Teruel Existe'], [/Ara Més/, 'Ara Més']]
const sigla = (l) => { for (const [re, s] of SIGLAS) if (re.test(l.destino) || re.test(l.texto)) return s; return l.texto.length <= 18 ? l.texto : l.texto.split(/[\s:-]+/).filter(w => /^[A-ZÁÉÍÓÚÑ]/.test(w)).map(w => w[0]).join('') }
const color = (fila) => { const m = fila.match(/\{\{\s*porcentaje\s*\|[^|}]*\|[^|}]*\|\s*(?:c=)?#?([0-9a-fA-F]{6})\s*\}\}/i) || fila.match(/bgcolor\s*=\s*"?#?([0-9a-fA-F]{6})/i); return m ? '#' + m[1].toLowerCase() : null }

/** Tabla nacional de cualquier año: la primera tabla cuyas filas (partido, votos, %, escaños) sumen 350 escaños. */
const numW = (s) => { const t = String(s ?? '').replace(/\{\{\s*(?:refn|efn|nota|ref)\b[\s\S]*?\}\}/gi, '').replace(/<sup[^>]*>.*?<\/sup>|<ref[^>]*>[\s\S]*?<\/ref>|<ref[^>]*\/>/g, '').replace(/&nbsp;|\{\{\s*esd\s*\}\}| | /gi, ' ').replace(/\{\{\s*(?:nts|formatnum)\s*\|\s*([\d.,\s]+)\s*\}\}/gi, '$1').replace(/'''?/g, '').replace(/<[^>]+>/g, '').trim(); return t }
const limpiaCelda = (c) => { // quita atributos «align="right" |» del principio
  let s = c, depth = 0
  for (let i = 0; i < s.length; i++) { const two = s.slice(i, i + 2); if (two === '[[' || two === '{{') { depth++; i++ } else if (two === ']]' || two === '}}') { depth--; i++ } else if (s[i] === '|' && depth === 0) { const pre = s.slice(0, i); if (/=/.test(pre) && !/\[\[|\{\{/.test(pre)) return s.slice(i + 1).trim(); break } }
  return s.trim()
}
const celdas = (fila) => { const out = []; for (const ln of fila.split('\n')) { if (!/^[|!]/.test(ln) || /^\|[-}+]/.test(ln)) continue; const body = ln.slice(1); const partes = []; { let d = 0, ini = 0; for (let i = 0; i < body.length; i++) { const two = body.slice(i, i + 2); if (two === '[[' || two === '{{') { d++; i++ } else if (two === ']]' || two === '}}') { d--; i++ } else if (d === 0 && (two === '||' || two === '!!')) { partes.push(body.slice(ini, i)); ini = i + 2; i++ } } partes.push(body.slice(ini)) } for (const p of partes) out.push(limpiaCelda(p)) } return out }
const esEntero = (t) => /^\d{1,3}(?:[ .,]\d{3})+$|^\d+$/.test(t)
const tablas = (t) => { const out = []; let i = 0; while ((i = t.indexOf('\n{|', i)) >= 0) { let d = 0, j = i; for (; j < t.length; j++) { if (t.startsWith('\n{|', j)) d++; else if (t.startsWith('\n|}', j)) { d--; if (d === 0) break } } out.push(t.slice(i + 1, j + 3)); i = j + 3 } return out }
function generica(t) {
  let mejor = null
  for (const tb of tablas(t)) {
    if (!/Votos|votos/.test(tb.slice(0, 3000))) continue
    const filas = tb.split(/\n\|-[^\n]*/).slice(1)
    const ps = []; let blancos = null
    for (const f of filas) {
      const c = celdas(f); if (c.length < 3 || /padding-left/.test(c[0])) continue
      const plano = c.join(' ')
      const ic = c.findIndex(x => /\[\[(?!(?:Archivo|File|Imagen|Image):)/i.test(x))
      const iv = c.findIndex(x => { const v = numW(x); return esEntero(v) && +v.replace(/\D/g, '') >= 1000 })
      if (iv < 0) continue
      if (/En blanco|Votos en blanco/i.test(plano) && ic < 0 || /^'*En blanco|^'*Votos en blanco/i.test(c[ic] ?? c[0] ?? '')) { blancos = +numW(c[iv]).replace(/\D/g, ''); continue }
      if (ic < 0 || ic > iv) continue
      const ip = c.findIndex((x, k) => k > iv && /^\d{1,2}(?:[.,]\d+)?$/.test(numW(x).replace(/\{\{\s*porcentaje\s*\|\s*([\d.,]+).*$/i, '$1')) || (k > iv && /\{\{\s*porcentaje/i.test(x)))
      const ie = c.findIndex((x, k) => k > Math.max(iv, ip) && /^\d{1,3}(?![\d.,]?\d)/.test(numW(x)))
      if (ie < 0) continue
      const esc = +numW(c[ie]).match(/^\d+/)[0]
      if (esc > 350) continue
      const l = c[ic].match(/\[\[(?!(?:Archivo|File|Imagen|Image):)([^|\]]+)(?:\|([^\]]+))?\]\]/i)
      const paren = c[ic].replace(/<[^>]+>/g, '').match(/\(([^()]{1,24})\)\s*'*\s*$/) || c[ic].match(/\]\]\s*\(([^()]{1,24})\)/)
      if (!l) continue
      ps.push({ destino: l[1].trim(), texto: (l[2] ?? l[1]).trim(), sigla: (c[ic].match(/Renglóndoble\|\s*\[\[[^\]]+\]\]\s*\|\s*([^}|]{1,24})\}\}/i) || paren)?.[1]?.replace(/'''?/g, '').trim(), votos: +numW(c[iv]).replace(/\D/g, ''), escanos: esc, color: (f.match(/bgcolor\s*=\s*"?#?([0-9a-fA-F]{6})/) || f.match(/background(?:-color)?\s*:\s*#([0-9a-fA-F]{6})/) || [])[1] })
      if (/Total|Votos válidos/i.test(plano)) ps.pop()
    }
    const s = ps.reduce((a, p) => a + p.escanos, 0)
    if (ps.length >= 4 && s === 350) { mejor = { partidos: ps, blancos }; break }
    if (ps.length >= 4 && (!mejor || Math.abs(s - 350) < Math.abs(mejor.s - 350))) mejor = { partidos: ps, blancos, s }
  }
  return mejor
}

/** Ficha de la elección (todos los años): participación y partidos principales. */
function ficha(t) {
  const ini = t.indexOf('{{Ficha de elección'); if (ini < 0) return null
  const lineas = t.slice(ini, ini + 30000).split('\n')
  const campo = {}
  for (const ln of lineas) { const m = ln.match(/^\s*\|\s*([a-záéíóúñ_]+?)(\d*)\s*=\s*(.*)$/i); if (m) (campo[m[1].toLowerCase() + m[2]] ??= m[3]); if (/^\}\}\s*$/.test(ln)) break }
  const ps = []
  for (let i = 1; i <= 20; i++) {
    if (!campo['partido' + i]) continue
    const l = enlace(campo['partido' + i]); const v = num(campo['votos' + i]), e = num(campo['diputados' + i])
    if (e == null) continue
    ps.push({ id: sigla(l), votos: v, pct: dec(campo['porcentaje' + i]), escanos: e })
  }
  const congreso = (s) => num(String(s ?? '').split(/<br|Senado/i)[0])
  return { participacion: dec(campo['participación']), censo: congreso(campo.registrados), votantes: congreso(campo.votantes), partidos: ps.filter(p => !/^(Otr|OTR)/.test(p.id)).sort((a, b) => (b.votos ?? 0) - (a.votos ?? 0) || b.escanos - a.escanos) }
}

/** Escaños por provincia (tabla «Por circunscripciones»), si ya está. */
function provincias(t) {
  const sec = seccion(t, 'Por circunscripciones'); if (!/Renglóndoble/i.test(sec)) return null
  const i = sec.search(/\{\|[^\n]*\n[^]*?Renglóndoble/i); const tabla = sec.slice(sec.lastIndexOf('{|', sec.indexOf('Renglóndoble')))
  const cab = [...tabla.slice(0, tabla.indexOf('Renglóndoble')).matchAll(/\n!([^\n]*)/g)].map(m => enlace(m[1].replace(/^[^|]*style="[^"]*"\s*\|/, '').replace(/\{\{\s*abbr\s*\|([^|]+)\|[^}]*\}\}/i, '$1')))
  const cols = cab.filter(c => c.texto && !/colspan|Tabla de/i.test(c.texto))
  const filas = tabla.split(/\n\|-[^\n]*\n/).slice(1)
  const out = []
  for (const f of filas) {
    const c = f.split('\n').filter(l => /^\|[^-}]/.test(l)).map(l => l.slice(1))
    if (c.length < cols.length) continue
    const nombre = enlace(c[0]).texto.replace(/<[^>]+>|'''/g, '').trim()
    if (!nombre || /Total/i.test(nombre)) continue
    const esc = {}
    cols.forEach((col, k) => { if (k < 2 || /Total/i.test(col.texto)) return; const m = c[k]?.match(/Renglóndoble\|\s*(?:''')?(\d+)(?:''')?[^|]*\|\s*([\d.,]+)\s*%/i); if (m) esc[sigla(col)] = [+m[1], dec(m[2])] })
    out.push({ n: nombre, esc })
  }
  return out.length >= 50 ? out : null
}

/** Totales de la tabla (votos válidos, nulos, votantes, electores, participación, % escrutado), si los trae. */
function totales(t) {
  const o = {}
  const v = (re) => { const m = t.match(re); return m ? +numW(m[1]).replace(/\D/g, '') || null : null }
  o.validos = v(/'''Votos válidos'''\s*\n\|\s*([^\n]+)/); o.nulos = v(/'''Votos nulos'''\s*\n\|\s*([^\n]+)/); o.votantes = v(/'''Votantes'''\s*\n\|\s*([^\n]+)/); o.censo = v(/'''Electores'''\s*\n\|\s*([^\n]+)/)
  const p = t.match(/'''Participación'''\s*\{\{\s*porcentaje\s*\|\s*([\d.,]+)/i); if (p) o.participacion = dec(p[1])
  const e = t.match(/\{\{\s*En curso\s*\|\s*([\d.,]+)\s*%/i); if (e) o.escrutado = dec(e[1])
  if (/sin incluir el voto CERA|únicamente al voto en España/i.test(t)) o.soloResidentes = true
  return o
}
// Colores de partidos que la tabla no trae en hexadecimal (configuración, no datos)
const COLOR = { PP: '#1d84ce', PSOE: '#e30613', Vox: '#63be21', UCD: '#197e36', AP: '#1f4fa0', CP: '#1f4fa0', PCE: '#c0172a', IU: '#a81e2a', CDS: '#3c9a3c', CiU: '#18307b', PNV: '#048904', ERC: '#ffb32e', Cs: '#eb6109', UPyD: '#e5007d', Podemos: '#672f6c', UP: '#672f6c', Sumar: '#e51c55', ECP: '#7b4a8f', 'EH Bildu': '#00d0b6', Amaiur: '#00a99d', HB: '#5b8c2a', Junts: '#20c0c2', BNG: '#adcfef', CC: '#ffd700', UPN: '#0056a3', Compromís: '#d95f02', 'Más País': '#0fdea0', FA: '#f03c00' }

const elecciones = []
for (const k of Object.keys(AÑOS).sort((a, b) => FECHA[a].localeCompare(FECHA[b]))) {
  const t = await wikitexto(k); if (!t) continue
  const f = ficha(t) ?? { partidos: [] }
  const g = generica(t)
  const suma = g ? g.partidos.reduce((a, p) => a + p.escanos, 0) : 0
  if (!g || suma !== 350) { log.avisos.push(`${k}: tabla con ${suma} escaños, no se usa`); continue }
  const tot = { ...totales(t) }
  const ff = (re) => { const ini = t.indexOf('{{Ficha de elección'); const m = t.slice(ini, ini + 30000).match(re); return m ? num(String(m[1]).split(/<br|Senado/i)[0]) : null }
  tot.censo ??= ff(/\n\s*\|\s*registrados\s*=\s*([^\n]+)/); tot.votantes ??= ff(/\n\s*\|\s*votantes\s*=\s*([^\n]+)/); tot.validos ??= ff(/\n\s*\|\s*válidos\s*=\s*([^\n]+)/)
  tot.nulos ??= ff(/\n\s*\|\s*nulos\s*=\s*([^\n]+)/); tot.participacion ??= f.participacion
  const blancos = g.blancos ?? ff(/\n\s*\|\s*blancos\s*=\s*([^\n]+)/)
  // Partidos: misma sigla, una sola fila (algunas tablas parten coaliciones)
  const ps = new Map()
  for (const p of g.partidos) {
    const l = { destino: p.destino, texto: p.texto }
    let id = SIGLAS.find(([re]) => re.test(l.destino) || re.test(l.texto))?.[1] ?? (p.sigla && p.sigla.length <= 16 ? p.sigla : sigla(l))
    id = id.replace(/^C's$/, 'Cs').replace(/^EAJ[-/]PNV$/, 'PNV')
    const x = ps.get(id) ?? { id, nombre: l.texto, votos: 0, escanos: 0, color: null }
    x.votos += p.votos; x.escanos += p.escanos; x.color ??= p.color ? '#' + p.color.toLowerCase() : null
    ps.set(id, x)
  }
  const partidos = [...ps.values()].map(p => ({ ...p, color: COLOR[p.id] ?? p.color })).sort((a, b) => b.escanos - a.escanos || b.votos - a.votos)
  const listados = partidos.reduce((a, p) => a + p.votos, 0)
  const validos = tot.validos && tot.validos >= listados ? tot.validos : listados + (blancos ?? 0)
  elecciones.push({ clave: k, fecha: FECHA[k], censo: tot.censo ?? null, votantes: tot.votantes ?? null, validos, blancos: blancos ?? null, nulos: tot.nulos ?? null, participacion: tot.participacion ?? null, escrutado: tot.escrutado ?? null, soloResidentes: !!tot.soloResidentes, otros: Math.max(0, validos - listados - (blancos ?? 0)), partidos })
  log.años[k] = [partidos.length, partidos.slice(0, 3).map(p => p.id + ' ' + p.escanos).join(', '), tot.participacion]
  if (!process.env.ELEC_LOCAL) await new Promise(r => setTimeout(r, 1200))
}
// Cambio de escaños frente a la elección anterior, por sigla (null si la sigla no se presentaba antes)
elecciones.forEach((e, i) => { const ant = elecciones[i - 1]; for (const p of e.partidos) { const q = ant?.partidos.find(x => x.id === p.id); p.dif = ant ? (q ? p.escanos - q.escanos : null) : null } })
const ult = elecciones.find(e => e.clave === ULTIMA)
if (!ult) { log.avisos.push('sin resultados de ' + ULTIMA + ': no se escribe'); writeFileSync(here('../fuentes/elecciones-log.json'), JSON.stringify(log, null, 1)); console.log('sin datos', log.avisos); process.exit(0) }
const datos = { fecha: new Date().toISOString().slice(0, 10), ultima: ULTIMA, elecciones }
mkdirSync(here('../public/elecciones/data'), { recursive: true })
writeFileSync(here('../public/elecciones/data/elecciones.json'), JSON.stringify(datos))
try {
  const R = here('../src/resumen.json'), r = existsSync(R) ? JSON.parse(readFileSync(R, 'utf8')) : {}
  r.elecciones = { fecha: FECHA[ULTIMA], participacion: ult.participacion, escrutado: ult.escrutado ?? 100, n: elecciones.length, partidos: ult.partidos.filter(x => x.escanos > 0).map(x => ({ id: x.id, e: x.escanos, c: x.color })) }
  writeFileSync(R, JSON.stringify(r, null, 1) + '\n'); log.resumen = r.elecciones
} catch (e) { log.avisos.push('resumen: ' + e.message) }
writeFileSync(here('../fuentes/elecciones-log.json'), JSON.stringify(log, null, 1))
console.log('ok', elecciones.length, 'elecciones', log.avisos)
