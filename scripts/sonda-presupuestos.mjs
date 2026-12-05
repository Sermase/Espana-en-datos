// Sonda para Presupuestos: baja de CONPREL (Hacienda) los ficheros de descarga directa (presupuestos y liquidaciones de
// las entidades locales, total nacional y una comunidad) y apunta qué son: tipo, tamaño, ficheros dentro del zip,
// hojas y primeras filas, o tablas si es Access (mdbtools). Solo con [sonda]. Escribe fuentes/sonda-presupuestos.json.
import { writeFileSync, mkdirSync, readdirSync, statSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const tmp = '/tmp/sonda-pres'; mkdirSync(tmp, { recursive: true })
const out = { fecha: new Date().toISOString(), ficheros: {} }
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const B = 'https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL/Consulta/DescargaFichero'
const sh = (c, a) => { try { return execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26 }).slice(0, 6000) } catch (e) { return 'ERROR ' + String(e.message).slice(0, 300) } }
const PRUEBAS = {
  presNacional2025: `${B}?CCAA=0&TipoDato=Presupuestos&Ejercicio=2025&TipoPublicacion=Definitiva`,
  liqNacional2023: `${B}?CCAA=0&TipoDato=Liquidaciones&Ejercicio=2023&TipoPublicacion=Definitiva`,
  liqMadrid2023: `${B}?CCAA=12&TipoDato=Liquidaciones&Ejercicio=2023&TipoPublicacion=Definitiva`,
  presAccess2025: `${B}?CCAA=&TipoDato=Presupuestos&Ejercicio=2025&TipoPublicacion=Access`,
}
for (const [n, u] of Object.entries(PRUEBAS)) {
  const o = out.ficheros[n] = { u }
  try {
    const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(300000) })
    o.estado = r.status; o.tipo = r.headers.get('content-type'); o.disp = r.headers.get('content-disposition')
    const buf = Buffer.from(await r.arrayBuffer()); o.bytes = buf.length
    const f = `${tmp}/${n}.bin`; writeFileSync(f, buf)
    o.magia = buf.subarray(0, 8).toString('hex')
    if (o.magia.startsWith('504b')) {
      o.zip = sh('unzip', ['-l', f])
      const d = `${tmp}/${n}`; mkdirSync(d, { recursive: true }); sh('unzip', ['-o', '-q', f, '-d', d])
      const todos = []; const rec = (p) => { for (const x of readdirSync(p)) { const q = `${p}/${x}`; if (statSync(q).isDirectory()) rec(q); else todos.push(q) } }; rec(d)
      o.dentro = todos.map(q => [q.slice(d.length), statSync(q).size])
      for (const q of todos.filter(q => /\.(mdb|accdb)$/i.test(q)).slice(0, 1)) { o.tablas = sh('mdb-tables', ['-1', q]); for (const t of o.tablas.split('\n').filter(Boolean).slice(0, 12)) o['t_' + t] = sh('mdb-export', [q, t]).slice(0, 1500) }
      for (const q of todos.filter(q => /\.(csv|txt)$/i.test(q)).slice(0, 3)) o['csv_' + q.slice(d.length)] = readFileSync(q, 'latin1').slice(0, 2500)
      // xlsx: es otro zip; listar hojas y compartir las primeras cadenas
      for (const q of todos.filter(q => /\.xlsx$/i.test(q)).slice(0, 2)) { const dx = q + '_x'; mkdirSync(dx, { recursive: true }); sh('unzip', ['-o', '-q', q, '-d', dx]); o['xlsx_' + q.slice(d.length)] = { hojas: sh('cat', [`${dx}/xl/workbook.xml`]).slice(0, 2500), cadenas: sh('head', ['-c', '4000', `${dx}/xl/sharedStrings.xml`]), hoja1: sh('head', ['-c', '3000', `${dx}/xl/worksheets/sheet1.xml`]) } }
    } else if (/text|html|json/.test(o.tipo ?? '')) o.texto = buf.toString('utf8').slice(0, 3000)
    else if (o.magia.startsWith('00010000')) { o.tablas = sh('mdb-tables', ['-1', f]) }
  } catch (e) { o.error = String(e.message) }
}
writeFileSync(here('../fuentes/sonda-presupuestos.json'), JSON.stringify(out, null, 1))
console.log('sonda presupuestos', Object.fromEntries(Object.entries(out.ficheros).map(([k, v]) => [k, [v.estado, v.tipo, v.bytes]])))
