// Presupuestos de los ayuntamientos: base de datos CONPREL del Ministerio de Hacienda (presupuestos iniciales de las
// entidades locales, en Access). Se baja el último ejercicio publicado, se exportan con mdbtools las tablas consolidadas
// (cada ayuntamiento con sus organismos y empresas) y se agrega por ayuntamiento: gasto por políticas y capítulos,
// ingresos por capítulos e IBI, con la población del propio inventario.
// Necesita `mdb-export` (paquete mdbtools) y `unzip`. Escribe public/presupuestos/data/presupuestos.json,
// resumen.presupuestos y fuentes/presupuestos-log.json.
import { writeFileSync, mkdirSync, readFileSync, existsSync, createReadStream, readdirSync, rmSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/presupuestos/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [], tipos: {} }
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const B = 'https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL/Consulta/DescargaFichero'
const tmp = '/tmp/presupuestos'; mkdirSync(tmp, { recursive: true })

// 1) Último ejercicio con fichero Access de presupuestos
let año = null, db = null
for (let a = new Date().getFullYear() + 1; a >= new Date().getFullYear() - 2 && !db; a--) {
  try {
    const r = await fetch(`${B}?CCAA=&TipoDato=Presupuestos&Ejercicio=${a}&TipoPublicacion=Access`, { headers: UA, signal: AbortSignal.timeout(600000) })
    const buf = Buffer.from(await r.arrayBuffer())
    log['intento' + a] = [r.status, r.headers.get('content-type'), buf.length]
    if (!r.ok || buf.subarray(0, 2).toString('hex') !== '504b') continue
    writeFileSync(`${tmp}/p.zip`, buf)
    execFileSync('unzip', ['-o', '-q', `${tmp}/p.zip`, '-d', tmp])
    const f = readdirSync(tmp).find(x => /\.(accdb|mdb)$/i.test(x))
    if (f) { año = a; db = `${tmp}/${f}` }
  } catch (e) { log.avisos.push(`ejercicio ${a}: ${e.message}`) }
}
if (!db) { log.avisos.push('Sin fichero de presupuestos'); writeFileSync(here('../fuentes/presupuestos-log.json'), JSON.stringify(log, null, 1)); console.log(log); process.exit(0) }
log.año = año

// Lee una tabla de Access fila a fila (CSV de mdb-export: comillas dobles, sin comas dentro de los números)
async function tabla(nombre, fila, base = db) {
  const p = spawn('mdb-export', [base, nombre])
  const rl = createInterface({ input: p.stdout, crlfDelay: Infinity })
  let cab = null, n = 0
  for await (const l of rl) {
    const c = []; let cur = '', q = false
    for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') q = !q; else if (ch === ',' && !q) { c.push(cur); cur = '' } else cur += ch }
    c.push(cur)
    if (!cab) { cab = c; continue }
    const o = {}; cab.forEach((k, i) => o[k] = c[i]?.trim()); fila(o); n++
  }
  log['filas_' + nombre + (base === db ? '' : '_liq')] = n
}

// 2) Inventario: ayuntamientos (tipo AA en el código) con su población
const ent = new Map()
await tabla('tb_inventario', (o) => {
  const tipo = o.codbdgel?.slice(5, 7); log.tipos[tipo] = (log.tipos[tipo] ?? 0) + 1
  if (o.id !== o.idente) return
  ent.set(o.id, { nombre: o.nombreppal, cod: o.codbdgel, tipo, pob: +o.poblacion || 0 })
})
const POL = { '01': 'Deuda pública', 11: 'Justicia', 13: 'Seguridad y movilidad ciudadana', 15: 'Vivienda y urbanismo', 16: 'Bienestar comunitario (agua, basuras, limpieza, alumbrado)', 17: 'Medio ambiente', 21: 'Pensiones', 22: 'Otras prestaciones a empleados', 23: 'Servicios sociales', 24: 'Fomento del empleo', 31: 'Sanidad', 32: 'Educación', 33: 'Cultura', 34: 'Deporte', 41: 'Agricultura, ganadería y pesca', 42: 'Industria y energía', 43: 'Comercio, turismo y pymes', 44: 'Transporte público', 45: 'Infraestructuras', 46: 'Investigación e innovación', 49: 'Otras actuaciones económicas', 91: 'Órganos de gobierno', 92: 'Servicios de carácter general', 93: 'Administración financiera y tributaria', 94: 'Transferencias a otras administraciones' }
const CAPG = { 1: 'Personal', 2: 'Compras y servicios', 3: 'Intereses', 4: 'Transferencias corrientes', 5: 'Fondo de contingencia', 6: 'Inversiones', 7: 'Transferencias de capital', 8: 'Activos financieros', 9: 'Devolución de deuda' }
const CAPI = { 1: 'Impuestos directos (IBI, IAE, vehículos, plusvalía)', 2: 'Impuestos indirectos (obras, ICIO)', 3: 'Tasas y precios públicos', 4: 'Transferencias corrientes (Estado y comunidad)', 5: 'Ingresos patrimoniales', 6: 'Venta de inversiones', 7: 'Transferencias de capital', 8: 'Activos financieros', 9: 'Préstamos' }
const pols = Object.keys(POL)
const acc = new Map()  // id → importes
const de = (id) => { let a = acc.get(id); if (!a) acc.set(id, a = { g: {}, i: {}, g2: {}, i2: {}, ibi3: 0, ibiSub: 0, fa: {}, fa1: {}, fp: {}, fp2: {}, fTodo: 0, f1: 0 }); return a }
const suma = (o, k, v) => { o[k] = (o[k] ?? 0) + v }
await tabla('tb_economica_cons', (o) => {
  const c = o.cdcta ?? '', v = +o.importe || 0, G = o.tipreig === 'G'
  if (!ent.has(o.id)) return
  const a = de(o.id)
  if (c.length === 1) suma(G ? a.g : a.i, c, v)
  else if (c.length === 2) suma(G ? a.g2 : a.i2, c[0], v)
  if (!G && /^11[234]$/.test(c)) a.ibi3 += v
  else if (!G && /^11[234]\./.test(c)) a.ibiSub += v
})
// En la clasificación por programas cada fila va al nivel al que la entidad presupuesta (área, política, grupo o
// programa) y puede haber además filas de total: se elige por entidad la lectura que cuadra con el total económico.
await tabla('tb_funcional_cons', (o) => {
  const g = o.cdfgr ?? '', v = +o.importe || 0
  if (!ent.has(o.id) || !g) return
  const a = de(o.id)
  a.fTodo += v; suma(a.fa, g[0], v); if (g.length >= 2) suma(a.fp, g.slice(0, 2), v)
  if (g.length === 1) { a.f1 += v; suma(a.fa1, g, v) }
  if (g.length === 2) suma(a.fp2, g, v)
})
const AREA = { 0: 'Deuda pública', 1: 'Servicios públicos básicos', 2: 'Protección y promoción social', 3: 'Bienes públicos preferentes (sanidad, educación, cultura, deporte)', 4: 'Actuaciones económicas', 9: 'Actuaciones de carácter general' }
const lect = { todo: 0, nivel1: 0, ninguna: 0 }
try { rmSync(tmp, { recursive: true, force: true }) } catch {}

// 2 bis) Liquidación más reciente (lo gastado de verdad): créditos definitivos (imported) frente a obligaciones
// reconocidas (importer) y previsiones definitivas frente a derechos reconocidos, más el remanente de tesorería
// para gastos generales (código 0). Se cruza con el presupuesto por el código de la entidad (codbdgel).
const liq = new Map(); let añoLiq = null
const tmpL = '/tmp/liquidaciones'; mkdirSync(tmpL, { recursive: true })
for (let a = año - 1; a >= año - 3 && !añoLiq; a--) {
  try {
    const r = await fetch(`${B}?CCAA=&TipoDato=Liquidaciones&Ejercicio=${a}&TipoPublicacion=Access`, { headers: UA, signal: AbortSignal.timeout(600000) })
    const buf = Buffer.from(await r.arrayBuffer())
    log['liqIntento' + a] = [r.status, buf.length]
    if (!r.ok || buf.subarray(0, 2).toString('hex') !== '504b') continue
    writeFileSync(`${tmpL}/l.zip`, buf)
    execFileSync('unzip', ['-o', '-q', `${tmpL}/l.zip`, '-d', tmpL])
    const f = readdirSync(tmpL).find(x => /\.(accdb|mdb)$/i.test(x)); if (!f) continue
    const base = `${tmpL}/${f}`, cod = new Map()
    await tabla('tb_inventario', (o) => { if (o.id === o.idente && o.codbdgel?.slice(5, 7) === 'AA') cod.set(o.id, o.codbdgel) }, base)
    const L = (id) => { const c = cod.get(id); if (!c) return null; let x = liq.get(c); if (!x) liq.set(c, x = { dG: 0, oG: 0, dInv: 0, oInv: 0, dI: 0, rI: 0, rtgg: null }); return x }
    await tabla('tb_economica_cons', (o) => {
      const c = o.cdcta ?? ''; if (c.length !== 1) return
      const x = L(o.id); if (!x) return
      const d = +o.imported || 0, r2 = +o.importer || 0
      if (o.tipreig === 'G') { x.dG += d; x.oG += r2; if (c === '6') { x.dInv += d; x.oInv += r2 } } else { x.dI += d; x.rI += r2 }
    }, base)
    await tabla('tb_remanente', (o) => { if ((o.cdrmte ?? '') === '0') { const x = L(o.id); if (x) x.rtgg = +o.importe || 0 } }, base)
    añoLiq = a
  } catch (e) { log.avisos.push(`liquidación ${a}: ${e.message}`) }
}
try { rmSync(tmpL, { recursive: true, force: true }) } catch {}
log.añoLiq = añoLiq; log.liquidaciones = liq.size; log.conRemanente = [...liq.values()].filter(x => x.rtgg != null).length

// 3) Ayuntamientos: [nombre, provincia, población, gasto total, ingreso total, IBI, gasto por capítulo 1-9, ingreso por capítulo 1-9, gasto por política, gasto por área,
//    liquidación de añoLiq: [créditos definitivos, obligaciones reconocidas, inversiones definitivas, inversiones reconocidas, previsiones de ingreso, derechos reconocidos, remanente para gastos generales] o null]
const k = (v) => Math.round(v / 1000)   // miles de euros
const munis = [], provs = {}, areas = Object.keys(AREA)
for (const [id, e] of ent) {
  if (e.tipo !== 'AA' || !e.pob) continue
  const a = acc.get(id); if (!a) continue
  const capG = (c) => a.g[c] ?? a.g2[c] ?? 0, capI = (c) => a.i[c] ?? a.i2[c] ?? 0
  const g = [1, 2, 3, 4, 5, 6, 7, 8, 9].reduce((s, c) => s + capG(c), 0), i = [1, 2, 3, 4, 5, 6, 7, 8, 9].reduce((s, c) => s + capI(c), 0)
  if (!g) continue
  const cerca = (x) => Math.abs(x - g) <= Math.max(1000, g * 0.02)
  let fa, fp
  if (cerca(a.fTodo)) { fa = a.fa; fp = a.fp; lect.todo++ }
  else if (cerca(a.f1)) { fa = a.fa1; fp = a.fp2; lect.nivel1++ }
  else { fa = a.fa; fp = a.fp; lect.ninguna++ }
  const pv = e.cod.slice(0, 2)
  munis.push([e.nombre.replace(/\s+/g, ' ').trim(), pv, e.pob, k(g), k(i), k(a.ibi3 || a.ibiSub), [1, 2, 3, 4, 5, 6, 7, 8, 9].map(c => k(capG(c))), [1, 2, 3, 4, 5, 6, 7, 8, 9].map(c => k(capI(c))), pols.map(p => k(fp[p] ?? 0)), areas.map(x => k(fa[x] ?? 0)), (() => { const x = liq.get(e.cod); return x && x.dG ? [k(x.dG), k(x.oG), k(x.dInv), k(x.oInv), k(x.dI), k(x.rI), x.rtgg == null ? null : k(x.rtgg)] : null })()])
  const P = provs[pv] ??= { pob: 0, gasto: 0, n: 0 }; P.pob += e.pob; P.gasto += g; P.n++
}
log.lectura = lect
munis.sort((a, b) => b[2] - a[2])
log.ayuntamientos = munis.length; log.muestra = munis.slice(0, 3)
const datos = { fecha: new Date().toISOString(), año, añoLiq, tipo: 'Presupuestos iniciales consolidados', politicas: pols.map(p => [p, POL[p]]), areas: areas.map(x => [x, AREA[x]]), capG: Object.values(CAPG), capI: Object.values(CAPI),
  provincias: Object.fromEntries(Object.entries(provs).map(([p, v]) => [p, { pob: v.pob, gasto: k(v.gasto), n: v.n }])), munis }
if (munis.length > 1000) writeFileSync(here('../public/presupuestos/data/presupuestos.json'), JSON.stringify(datos))
else log.avisos.push('Pocos ayuntamientos: no se sobrescribe')
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  const pob = munis.reduce((s, m) => s + m[2], 0), g = munis.reduce((s, m) => s + m[3], 0)
  const pt = pols.map((p, j) => [POL[p], munis.reduce((s, m) => s + m[8][j], 0)]).sort((a, b) => b[1] - a[1])
  if (munis.length > 1000) r.presupuestos = { año, porHab: Math.round(g * 1000 / pob), n: munis.length, total: g, top: pt.slice(0, 5) }
  writeFileSync(rp, JSON.stringify(r, null, 1))
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/presupuestos-log.json'), JSON.stringify(log, null, 1))
console.log('presupuestos', año, munis.length, log.avisos)
