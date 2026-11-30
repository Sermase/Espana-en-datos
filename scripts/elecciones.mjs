// Elecciones generales: resultados del Congreso desde Wikipedia (que recoge el escrutinio del Ministerio del Interior).
// La web oficial de resultados y el portal Infoelectoral no admiten descargas automáticas; Wikipedia (CC BY-SA 4.0) sí.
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
const SIGLAS = [[/^Partido Popular/, 'PP'], [/Socialista Obrero|Grupo Parlamentario Socialista/, 'PSOE'], [/^Vox/, 'Vox'], [/Esquerra Republicana/, 'ERC'], [/^Frente Amplio/, 'FA'], [/Euskal Herria Bildu/, 'EH Bildu'], [/^Junts/, 'Junts'], [/Adelante Andaluc/, 'Adelante Andalucía'], [/^Compromís/, 'Compromís'], [/Bloque Nacionalista Galego/, 'BNG'], [/Nacionalista Vasco/, 'PNV'], [/^Coalición Canaria/, 'CC'], [/Unión del Pueblo Navarro/, 'UPN'], [/Se Acabó la Fiesta/, 'SALF'], [/^Podemos/, 'Podemos'], [/^Frente Obrero/, 'Frente Obrero'], [/Animalista/, 'PACMA'], [/Unidad del Pueblo Canario/, 'UPC'], [/^Sumar/, 'Sumar'], [/Ciudadanos/, 'Cs'], [/Unidas Podemos|Unidos Podemos/, 'Unidas Podemos'], [/Más País/, 'Más País'], [/Teruel Existe/, 'Teruel Existe'], [/Ara Més/, 'Ara Més']]
const sigla = (l) => { for (const [re, s] of SIGLAS) if (re.test(l.destino) || re.test(l.texto)) return s; return l.texto.length <= 18 ? l.texto : l.texto.split(/[\s:-]+/).filter(w => /^[A-ZÁÉÍÓÚÑ]/.test(w)).map(w => w[0]).join('') }
const color = (fila) => { const m = fila.match(/\{\{\s*porcentaje\s*\|[^|}]*\|[^|}]*\|\s*(?:c=)?#?([0-9a-fA-F]{6})\s*\}\}/i) || fila.match(/bgcolor\s*=\s*"?#?([0-9a-fA-F]{6})/i); return m ? '#' + m[1].toLowerCase() : null }

/** Tabla «Generales»: una fila por candidatura con votos, escaños y cambio. */
function tablaNacional(t) {
  const sec = seccion(t, 'Generales'); if (!sec) return null
  const tabla = sec.slice(sec.indexOf('{|'), sec.indexOf('\n|}') + 3)
  const filas = tabla.split(/\n\|-[^\n]*\n/).slice(1)
  const partidos = []; const tot = {}
  for (const f of filas) {
    const celdas = f.split('\n').filter(l => /^[|!]/.test(l) && !/^\|\}/.test(l)).map(l => l.replace(/^[|!]\s*/, ''))
    const plano = celdas.join(' ')
    const pie = plano.match(/'''(Votos válidos|Votos nulos|Votantes|Abstención|Electores)'''\s*\|?\s*([\d{}esdEScn\s.,]+)/)
    if (pie) { tot[{ 'Votos válidos': 'validos', 'Votos nulos': 'nulos', Votantes: 'votantes', 'Abstención': 'abstencion', Electores: 'censo' }[pie[1]]] = num(celdas.find(c => /\d\{\{esd\}\}|\d{4,}/.test(c.replace(/'''[^']*'''/, '')) && !/'''/.test(c)) ?? pie[2]) }
    const part = plano.match(/'''Participación'''\s*\{\{\s*porcentaje\s*\|\s*([\d.,]+)/i); if (part) tot.participacion = dec(part[1])
    const esc = plano.match(/\{\{\s*En curso\s*\|\s*([\d.,]+)\s*%/i); if (esc) tot.escrutado = dec(esc[1])
    if (/^En blanco/.test(celdas[1] ?? '')) { tot.blancos = num(celdas[2]); continue }
    if (celdas.length < 7 || !/\[\[/.test(celdas[1] ?? '')) continue
    const l = enlace(celdas[1]), cambio = celdas[7] ?? ''
    const d = /Creciente/i.test(cambio) ? num(cambio.replace(/\{\{[^}]*\}\}/g, '')) : /Decreciente/i.test(cambio) ? -num(cambio.replace(/\{\{[^}]*\}\}/g, '')) : /Igual/i.test(cambio) ? 0 : null
    partidos.push({ id: sigla(l), nombre: l.texto, votos: num(celdas[2]), escanos: num(celdas[6]) ?? 0, dif: d, color: color(f) })
  }
  return { partidos, ...tot }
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

const datos = { fecha: new Date().toISOString().slice(0, 10), ultima: ULTIMA, fechaUltima: FECHA[ULTIMA], historia: [] }
for (const k of Object.keys(AÑOS)) {
  const t = await wikitexto(k); if (!t) continue
  const f = ficha(t)
  if (k === ULTIMA) {
    const n = tablaNacional(t)
    if (!n || n.partidos.reduce((s, p) => s + p.escanos, 0) !== 350) { log.avisos.push('tabla nacional incompleta: ' + (n ? n.partidos.reduce((s, p) => s + p.escanos, 0) : 'sin tabla')); }
    else {
      const listados = n.partidos.reduce((s, p) => s + (p.votos ?? 0), 0)
      n.otros = n.validos ? n.validos - (n.blancos ?? 0) - listados : null
      datos.nacional = n
      datos.provincias = provincias(t)
    }
  }
  if (f) { datos.historia.push({ clave: k, fecha: FECHA[k], participacion: f.participacion, partidos: f.partidos.slice(0, 8) }); log.años[k] = [f.participacion, f.partidos.length, f.partidos.slice(0, 2).map(p => p.id + ' ' + p.escanos).join(', ')] }
  if (!process.env.ELEC_LOCAL) await new Promise(r => setTimeout(r, 1200))
}
// La última de la historia sale de la tabla completa, no de la ficha.
if (datos.nacional) {
  const h = datos.historia.find(x => x.clave === ULTIMA), n = datos.nacional
  const conjunto = n.validos ?? 0
  const top = [...n.partidos].sort((a, b) => b.votos - a.votos).slice(0, 8).map(p => ({ id: p.id, votos: p.votos, pct: conjunto ? Math.round(p.votos / conjunto * 10000) / 100 : null, escanos: p.escanos }))
  if (h) { h.partidos = top; h.participacion = n.participacion ?? h.participacion } else datos.historia.push({ clave: ULTIMA, fecha: FECHA[ULTIMA], participacion: n.participacion, partidos: top })
}
if (!datos.nacional) { log.avisos.push('sin resultados de ' + ULTIMA + ': no se escribe'); writeFileSync(here('../fuentes/elecciones-log.json'), JSON.stringify(log, null, 1)); console.log('sin datos', log.avisos); process.exit(0) }
mkdirSync(here('../public/elecciones/data'), { recursive: true })
writeFileSync(here('../public/elecciones/data/elecciones.json'), JSON.stringify(datos))
try {
  const R = here('../src/resumen.json'), r = existsSync(R) ? JSON.parse(readFileSync(R, 'utf8')) : {}
  const p = [...datos.nacional.partidos].sort((a, b) => b.escanos - a.escanos)
  r.elecciones = { fecha: FECHA[ULTIMA], participacion: datos.nacional.participacion, escrutado: datos.nacional.escrutado ?? 100, partidos: p.filter(x => x.escanos > 0).map(x => ({ id: x.id, e: x.escanos, c: x.color })) }
  writeFileSync(R, JSON.stringify(r, null, 1) + '\n'); log.resumen = r.elecciones
} catch (e) { log.avisos.push('resumen: ' + e.message) }
log.nacional = { partidos: datos.nacional.partidos.length, otros: datos.nacional.otros, escrutado: datos.nacional.escrutado, provincias: datos.provincias?.length ?? 0 }
writeFileSync(here('../fuentes/elecciones-log.json'), JSON.stringify(log, null, 1))
console.log('ok', log.nacional, log.avisos)
