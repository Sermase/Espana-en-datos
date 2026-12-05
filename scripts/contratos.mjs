// Contratos públicos: lo que se ha publicado en las últimas semanas en la Plataforma de Contratación del Sector Público
// (sindicación ATOM, CODICE): licitaciones y adjudicaciones con su órgano, tipo, procedimiento, importe sin IVA, lugar,
// número de ofertas y empresa adjudicataria. Recorre las páginas del ATOM de la más nueva hacia atrás hasta MAX_PAGINAS
// o DIAS días, y se queda con el último estado de cada expediente.
// Las personas físicas adjudicatarias (NIF que empieza por número o X, Y, Z) no se nombran nunca: cuentan como «persona física».
// Escribe public/contratos/data/contratos.json, resumen.contratos y fuentes/contratos-log.json (con una entrada de muestra).
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
mkdirSync(here('../public/contratos/data'), { recursive: true })
const log = { fecha: new Date().toISOString(), avisos: [], paginas: {}, codigos: { estado: {}, tipo: {}, proc: {}, nivel: {}, sistema: {}, sistemaAM: {} }, cadenas: {} }
const espera = (ms) => new Promise(s => setTimeout(s, ms))
const UA = { 'User-Agent': 'espana-en-datos/1.0 (https://github.com/Sermase/Espana-en-datos)' }
const MAX_PAGINAS = +(process.env.CONTRATOS_PAGINAS ?? 45), DIAS = 31
// Cada página son unos 5 MB y el servidor va lento: tope de tiempo por fuente (minutos)
const MINUTOS = { plataforma: 12, agregadas: 5 }, t0 = Date.now()
const FEEDS = {
  plataforma: 'https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_643/licitacionesPerfilesContratanteCompleto3.atom',
  agregadas: 'https://contrataciondelsectorpublico.gob.es/sindicacion/sindicacion_1044/PlataformasAgregadasSinMenores.atom',
}
const NUTS = { ES11: 'Galicia', ES12: 'Asturias', ES13: 'Cantabria', ES21: 'País Vasco', ES22: 'Navarra', ES23: 'La Rioja', ES24: 'Aragón', ES30: 'Madrid', ES41: 'Castilla y León', ES42: 'Castilla-La Mancha', ES43: 'Extremadura', ES51: 'Cataluña', ES52: 'C. Valenciana', ES53: 'Illes Balears', ES61: 'Andalucía', ES62: 'Murcia', ES63: 'Ceuta', ES64: 'Melilla', ES70: 'Canarias' }
const TIPO = { 1: 'Suministros', 2: 'Servicios', 3: 'Obras', 21: 'Gestión de servicios públicos', 22: 'Concesión de servicios', 31: 'Concesión de obras públicas', 32: 'Concesión de obras', 40: 'Colaboración público-privada', 7: 'Administrativo especial', 8: 'Privado', 50: 'Patrimonial' }
const PROC = { 1: 'Abierto', 2: 'Restringido', 3: 'Negociado sin publicidad', 4: 'Negociado con publicidad', 5: 'Diálogo competitivo', 6: 'Contrato menor', 7: 'Derivado de acuerdo marco', 8: 'Concurso de proyectos', 9: 'Abierto simplificado', 10: 'Asociación para la innovación', 12: 'Sistema dinámico de adquisición', 13: 'Licitación con negociación', 100: 'Normas internas' }
// Divisiones CPV (dos primeras cifras)
const CPV = { '03': 'Agricultura y alimentos frescos', '09': 'Combustibles y energía', 14: 'Minería', 15: 'Alimentos y bebidas', 16: 'Maquinaria agrícola', 18: 'Ropa y calzado', 19: 'Cuero y textiles', 22: 'Impresos', 24: 'Productos químicos', 30: 'Equipos de oficina e informática', 31: 'Material eléctrico e iluminación', 32: 'Telecomunicaciones (equipos)', 33: 'Material médico y farmacéutico', 34: 'Vehículos y transporte', 35: 'Seguridad y defensa', 37: 'Instrumentos, deporte y juegos', 38: 'Laboratorio y precisión', 39: 'Mobiliario', 41: 'Agua', 42: 'Maquinaria industrial', 43: 'Maquinaria de obra', 44: 'Materiales de construcción', 45: 'Obras de construcción', 48: 'Programas informáticos', 50: 'Reparación y mantenimiento', 51: 'Instalación', 55: 'Hostelería y restauración', 60: 'Transporte', 63: 'Servicios de transporte y viajes', 64: 'Correos y telecomunicaciones', 65: 'Agua, luz y gas (suministro)', 66: 'Banca y seguros', 70: 'Inmobiliarios', 71: 'Arquitectura e ingeniería', 72: 'Servicios informáticos', 73: 'Investigación y desarrollo', 75: 'Administración y defensa', 76: 'Petróleo y gas (servicios)', 77: 'Agricultura y jardinería', 79: 'Servicios a empresas', 80: 'Educación y formación', 85: 'Salud y servicios sociales', 90: 'Residuos, limpieza y medio ambiente', 92: 'Ocio, cultura y deporte', 98: 'Otros servicios' }

const uno = (t, tag) => { const m = t.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`)); return m ? m[1].trim() : null }
const bloques = (t, tag) => [...t.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => m[1])
const num = (s) => { const v = s == null ? NaN : parseFloat(s); return isFinite(v) ? v : null }
const deco = (s) => s?.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)) ?? null
// Tipo de administración: por la cadena de órganos de la Plataforma y, si no basta, por el nombre del órgano
function nivelDe(cadena, organo) {
  const t = cadena.join(' / '), o = organo ?? ''
  if (/ENTIDADES LOCALES/i.test(t) || /ayuntamiento|ajuntament|concello|udala|diputaci|mancomun|comarca|cabildo|consell insular|consorci|municipal/i.test(o)) return 'Ayuntamientos y entes locales'
  if (/universi/i.test(t + o)) return 'Universidades'
  if (/COMUNIDADES Y CIUDADES/i.test(t) || /junta de |generalitat|xunta|gobierno vasco|eusko|gobierno de (arag|canar|navar|la rioja|cantabria|extremadura)|comunidad de madrid|consejer|conselleria|conselleria|departament|servicio (andaluz|madrile|gallego|canario|murciano|riojano|navarro|vasco|aragon|extreme|cántabro|cantabro) de salud|osakidetza|govern |principado|región de murcia|ciudad autónoma/i.test(t + ' ' + o)) return 'Comunidades autónomas'
  if (/OTRAS ENTIDADES/i.test(t)) return 'Empresas y entes públicos'
  if (/ministerio|secretar[ií]a (de estado|general)|subsecretar|armada|ej[ée]rcito|guardia civil|polic[ií]a|saeco|intendencia|jae |mando|cgea|acuartelamiento|instituto nacional|agencia estatal|patrimonio nacional|sepe|delegaci[oó]n del gobierno|tesorer[ií]a general|seguridad social|ingesa|aeat|agencia tributaria|confederaci[oó]n hidrogr|canales del taibilla|direcci[oó]n general|dirección provincial|estado mayor/i.test(t + ' ' + o)) return 'Estado'
  return 'Otros'
}
const persona = (nif) => !nif || /^[0-9XYZKLM]/i.test(nif.trim())
const sube = (o, k) => { o[k] = (o[k] ?? 0) + 1 }

const exp = new Map()   // expediente → último estado
let muestra = null, hasta = null, desde = null
const desdeFeed = {}
for (const [feed, inicio] of Object.entries(FEEDS)) {
  let url = inicio, n = 0, limite = null
  const fin = Date.now() + MINUTOS[feed] * 60000
  log.paginas[feed] = 0
  while (url && n < MAX_PAGINAS && Date.now() < fin) {
    let t
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(Math.max(20000, fin - Date.now() + 30000)) })
      if (!r.ok) throw new Error('HTTP ' + r.status)
      t = await r.text()
    } catch (e) { log.avisos.push(`${feed} página ${n}: ${e.message}`); break }
    n++; log.paginas[feed] = n; log.segundos = Math.round((Date.now() - t0) / 1000)
    console.log(feed, n, log.segundos + ' s')
    const sig = t.match(/<link href="([^"]+)" rel="next"\/>/)?.[1] ?? null
    let viejas = 0
    for (const e of bloques(t, 'entry')) {
      const upd = uno(e, 'updated'); if (!upd) continue
      const d = new Date(upd)
      if (!limite) { limite = new Date(d.getTime() - DIAS * 864e5); if (!hasta || d > hasta) hasta = d }
      if (d < limite) { viejas++; continue }
      if (!desde || d < desde) desde = d
      if (!desdeFeed[feed] || d < desdeFeed[feed]) desdeFeed[feed] = d
      const id = uno(e, 'cbc:ContractFolderID') + '|' + (uno(e, 'id') ?? '')
      if (exp.has(id)) continue   // ya tenemos un estado más reciente
      const estado = uno(e, 'cbc-place-ext:ContractFolderStatusCode') ?? '?'
      const party = e.match(/<cac-place-ext:LocatedContractingParty>([\s\S]*?)<\/cac-place-ext:LocatedContractingParty>/)?.[1] ?? ''
      const organo = deco(party.match(/<cac:Party>[\s\S]*?<cac:PartyName>\s*<cbc:Name>([^<]*)<\/cbc:Name>/)?.[1] ?? null)
      const cadena = [...party.matchAll(/<cac-place-ext:ParentLocatedParty>\s*<cac:PartyName>\s*<cbc:Name>([^<]*)<\/cbc:Name>/g)].map(m => deco(m[1].trim()))
      const nivel = nivelDe(cadena, organo)
      if (Object.keys(log.cadenas).length < 60 && !log.cadenas[nivel + ' · ' + cadena.slice(-3).join(' / ')]) log.cadenas[nivel + ' · ' + cadena.slice(-3).join(' / ')] = organo
      const pp = e.match(/<cac:ProcurementProject>([\s\S]*?)<\/cac:ProcurementProject>/)?.[1] ?? ''
      const tipo = uno(pp, 'cbc:TypeCode'), cpv = uno(pp, 'cbc:ItemClassificationCode')
      const presupuesto = num(uno(pp.match(/<cac:BudgetAmount>([\s\S]*?)<\/cac:BudgetAmount>/)?.[1] ?? '', 'cbc:TaxExclusiveAmount'))
      const nuts = uno(pp.match(/<cac:RealizedLocation>([\s\S]*?)<\/cac:RealizedLocation>/)?.[1] ?? '', 'cbc:CountrySubentityCode')
      const tp = e.match(/<cac:TenderingProcess>([\s\S]*?)<\/cac:TenderingProcess>/)?.[1] ?? ''
      const proc = uno(tp, 'cbc:ProcedureCode'), sistema = uno(e, 'cbc:ContractingSystemCode') ?? '?'
      const titulo = deco(uno(e, 'title'))
      // 1 = se establece un acuerdo marco (techo); 3 = contrato basado en un acuerdo marco (gasto de verdad)
      const am = sistema === '1' || (sistema !== '3' && /acuerdos? marco|^\s*a\.?m\.?h?\b/i.test(titulo ?? ''))
      sube(log.codigos.sistema, sistema); if (/acuerdos? marco/i.test(titulo ?? '')) sube(log.codigos.sistemaAM, sistema)
      const res = bloques(e, 'cac:TenderResult').map(b => {
        const w = b.match(/<cac:WinningParty>([\s\S]*?)<\/cac:WinningParty>/)?.[1] ?? ''
        const nif = w.match(/<cbc:ID schemeName="NIF">([^<]*)<\/cbc:ID>/)?.[1] ?? uno(w, 'cbc:ID')
        const nombre = deco(uno(w, 'cbc:Name'))
        const lmt = b.match(/<cac:LegalMonetaryTotal>([\s\S]*?)<\/cac:LegalMonetaryTotal>/)?.[1] ?? ''
        return { ofertas: num(uno(b, 'cbc:ReceivedTenderQuantity')), importe: num(uno(lmt, 'cbc:TaxExclusiveAmount')), nif: nif?.trim() ?? null, empresa: nombre && !persona(nif) ? nombre : null, persona: !!w && persona(nif) }
      })
      if (!muestra && res.some(r => r.importe)) muestra = e.slice(0, 20000)
      sube(log.codigos.estado, estado); sube(log.codigos.tipo, tipo ?? '?'); sube(log.codigos.proc, proc ?? '?'); sube(log.codigos.nivel, nivel)
      exp.set(id, { feed, estado, titulo, am, organo, nivel, tipo, cpv: cpv?.slice(0, 2) ?? null, presupuesto, ccaa: nuts ? NUTS[nuts.slice(0, 4)] ?? null : null, proc, res, fecha: upd.slice(0, 10) })
    }
    if (viejas > 0 && viejas >= bloques(t, 'entry').length * 0.9) break   // la página ya es casi toda anterior a la ventana
    url = sig
    await espera(400)
  }
}
log.expedientes = exp.size

// Las dos fuentes llegan a fechas distintas: se corta en el día siguiente a la más tardía de sus primeras fechas,
// para que el periodo sea el mismo para todas
const fechas = Object.values(desdeFeed).map(d => d.getTime())
if (fechas.length) desde = new Date(Math.max(...fechas) + 864e5)
const corte = desde?.toISOString().slice(0, 10) ?? ''
log.desdeFeed = Object.fromEntries(Object.entries(desdeFeed).map(([k, v]) => [k, v.toISOString()])); log.corte = corte
// Agregados
const lista = [...exp.values()].filter(x => x.fecha >= corte)
const adjTodo = lista.filter(x => (x.estado === 'ADJ' || x.estado === 'RES') && x.res.some(r => r.importe))
// Los acuerdos marco fijan techos de gasto para años, no gasto: van aparte
const adj = adjTodo.filter(x => !x.am), marco = adjTodo.filter(x => x.am)
const lic = lista.filter(x => x.estado === 'PUB')
const suma = (a) => a.reduce((s, x) => s + x, 0)
const importe = (x) => suma(x.res.map(r => r.importe ?? 0))
const agrupa = (arr, clave, nombres) => {
  const m = {}
  for (const x of arr) { const k = clave(x) ?? 'otros'; (m[k] ??= { n: 0, eur: 0 }); m[k].n++; m[k].eur += importe(x) }
  return Object.entries(m).map(([k, v]) => ({ id: k, nombre: nombres?.[k] ?? k, n: v.n, eur: Math.round(v.eur) })).sort((a, b) => b.eur - a.eur)
}
const lotes = adj.flatMap(x => x.res.filter(r => r.importe))
const ofertas = { 1: 0, 2: 0, 3: 0, '4-5': 0, '6-10': 0, 'más de 10': 0 }
for (const r of lotes) { const o = r.ofertas; if (!o) continue; const k = o === 1 ? 1 : o === 2 ? 2 : o === 3 ? 3 : o <= 5 ? '4-5' : o <= 10 ? '6-10' : 'más de 10'; ofertas[k]++ }
const emp = {}
for (const x of adj) for (const r of x.res) if (r.empresa && r.importe) { const k = r.nif ?? r.empresa; (emp[k] ??= { nombre: r.empresa, n: 0, eur: 0 }); emp[k].n++; emp[k].eur += r.importe }
const org = {}
for (const x of adj) { const k = x.organo ?? '?'; (org[k] ??= { n: 0, eur: 0, nivel: x.nivel }); org[k].n++; org[k].eur += importe(x) }
const datos = {
  fecha: new Date().toISOString(), desde: desde?.toISOString().slice(0, 10) ?? null, hasta: hasta?.toISOString().slice(0, 10) ?? null,
  expedientes: lista.length, licitando: { n: lic.length, eur: Math.round(suma(lic.map(x => x.presupuesto ?? 0))) },
  adjudicados: { n: adj.length, lotes: lotes.length, eur: Math.round(suma(adj.map(importe))), personas: lotes.filter(r => r.persona).length },
  porTipo: agrupa(adj, x => TIPO[x.tipo] ? x.tipo : 'otros', { ...TIPO, otros: 'Otros' }), porProc: agrupa(adj, x => PROC[x.proc] ? x.proc : 'otros', { ...PROC, otros: 'Otros' }), porNivel: agrupa(adj, x => x.nivel), porCcaa: agrupa(adj, x => x.ccaa), porCpv: agrupa(adj, x => x.cpv, CPV).slice(0, 15),
  marco: { n: marco.length, eur: Math.round(suma(marco.map(importe))), grandes: marco.map(x => ({ titulo: x.titulo, organo: x.organo, eur: Math.round(importe(x)), lotes: x.res.length, fecha: x.fecha })).sort((a, b) => b.eur - a.eur).slice(0, 8) },
  ofertas, conOfertas: lotes.filter(r => r.ofertas).length,
  empresas: Object.values(emp).sort((a, b) => b.eur - a.eur).slice(0, 25).map(e => ({ ...e, eur: Math.round(e.eur) })),
  organos: Object.entries(org).map(([k, v]) => ({ nombre: k, ...v, eur: Math.round(v.eur) })).sort((a, b) => b.eur - a.eur).slice(0, 20),
  grandes: adj.map(x => ({ titulo: x.titulo, organo: x.organo, eur: Math.round(importe(x)), tipo: TIPO[x.tipo] ?? null, ofertas: x.res.length === 1 ? x.res[0].ofertas : null, empresa: x.res.length === 1 ? (x.res[0].empresa ?? (x.res[0].persona ? 'Persona física' : null)) : `${x.res.length} lotes`, fecha: x.fecha, ccaa: x.ccaa }))
    .sort((a, b) => b.eur - a.eur).slice(0, 30),
  // Un punto por adjudicación para el gráfico de la lluvia de contratos (importe, tipo, ofertas)
  puntos: adj.map(x => [Math.round(importe(x)), +(x.tipo ?? 0), x.res[0]?.ofertas ?? null, x.fecha]).filter(p => p[0] > 0).sort((a, b) => a[3] < b[3] ? -1 : 1).slice(-4000),
}
if (lista.length) writeFileSync(here('../public/contratos/data/contratos.json'), JSON.stringify(datos))
else log.avisos.push('Sin expedientes: no se sobrescribe el fichero')
try {
  const rp = here('../src/resumen.json'), r = existsSync(rp) ? JSON.parse(readFileSync(rp, 'utf8')) : {}
  if (lista.length) {
    const t = Object.values(ofertas).reduce((a, b) => a + b, 0)
    r.contratos = { n: adj.length, eur: datos.adjudicados.eur, desde: datos.desde, hasta: datos.hasta, unaOferta: t ? Math.round(ofertas[1] / t * 100) : null, tipos: datos.porTipo.slice(0, 4).map(x => [x.nombre, x.eur]) }
    writeFileSync(rp, JSON.stringify(r, null, 1))
  }
} catch (e) { log.avisos.push('resumen: ' + e.message) }
mkdirSync(here('../fuentes'), { recursive: true })
writeFileSync(here('../fuentes/contratos-log.json'), JSON.stringify(log, null, 1))
writeFileSync(here('../fuentes/contratos-muestra.xml'), muestra ?? '')
console.log('contratos', lista.length, 'expedientes', adj.length, 'adjudicados', log.paginas, log.avisos)
