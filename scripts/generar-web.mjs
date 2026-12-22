// Lo que la web calcula de sí misma antes de cada build (npm lo lanza solo: «prebuild» y «predev»). No baja nada.
//  1) src/generado/indice.json: las secciones de cada tema, leídas de src/<tema>/App.tsx, para el buscador.
//  2) public/buscar/municipios.json: nombre y código de cada municipio, para buscarlo desde cualquier página.
//  3) public/buscar/mapa.json: rejilla de España (0,1°) con un dato real por área, para la España de puntos de la portada.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { feature } from 'topojson-client'
const ruta = p => fileURLToPath(new URL('../' + p, import.meta.url))
const lee = p => JSON.parse(readFileSync(ruta(p), 'utf8'))
mkdirSync(ruta('src/generado'), { recursive: true }); mkdirSync(ruta('public/buscar'), { recursive: true })

// ── 1) Secciones ──────────────────────────────────────────────────────────────────────────────
const OCULTAS = { empresas: () => ({ grandes: false }), agricultura: () => ({ territorio: !!lee('public/agricultura/data/agricultura.json').regiones }) }
const indice = {}
for (const t of readdirSync(ruta('src'))) {
  if (!existsSync(ruta(`src/${t}/App.tsx`)) || ['acerca', 'datos', 'pantalla', 'agua'].includes(t)) continue
  const s = readFileSync(ruta(`src/${t}/App.tsx`), 'utf8')
  const xs = [...s.matchAll(/\{ id: '([\w-]+)'(?: as const)?, (?:nombre|n): (?:'([^']+)'|"([^"]+)"|`([^`$]+)`), icon:/g)].map(m => [m[1], m[2] ?? m[3] ?? m[4]])
  // secciones que la página esconde cuando su dato no llega: tampoco salen en el buscador
  const hay = OCULTAS[t]?.()
  const ver = hay ? xs.filter(x => hay[x[0]] !== false) : xs
  if (ver.length) indice[t] = ver
}
writeFileSync(ruta('src/generado/indice.json'), JSON.stringify(indice))

// ── 2) Municipios ─────────────────────────────────────────────────────────────────────────────
const muni = lee('public/poblacion/data/municipios.json'), ult = m => [...m[1]].reverse().find(v => v != null) ?? 0
const orden = Object.entries(muni.m).sort((a, b) => ult(b[1]) - ult(a[1]))
writeFileSync(ruta('public/buscar/municipios.json'), JSON.stringify(orden.map(([id, m]) => [id, m[0]])))

// ── 3) Rejilla de la portada ──────────────────────────────────────────────────────────────────
const PASO = 0.1, X0 = -18.3, X1 = 4.5, Y0 = 27.5, Y1 = 43.9
const nx = Math.round((X1 - X0) / PASO), ny = Math.round((Y1 - Y0) / PASO)
const topo = lee('public/poblacion/data/municipios.topo.json')
const munis = feature(topo, Object.values(topo.objects)[0]).features
const de = new Array(nx * ny).fill(null) // municipio de cada casilla
const dentro = (x, y, anillos) => { let c = false; for (const r of anillos) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c } return c }
for (const f of munis) {
  const polis = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
  for (const p of polis) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9
    for (const [x, y] of p[0]) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y }
    for (let j = Math.max(0, Math.floor((c - Y0) / PASO)); j <= Math.min(ny - 1, Math.ceil((d - Y0) / PASO)); j++)
      for (let i = Math.max(0, Math.floor((a - X0) / PASO)); i <= Math.min(nx - 1, Math.ceil((b - X0) / PASO)); i++)
        if (de[j * nx + i] == null && dentro(X0 + (i + .5) * PASO, Y0 + (j + .5) * PASO, p)) de[j * nx + i] = f.properties
  }
}
// casillas de costa que se quedan fuera por poco: toman el municipio de al lado
for (let v = 0; v < 2; v++) { const copia = [...de]; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (copia[j * nx + i]) continue; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = i + di >= 0 && i + di < nx ? copia[(j + dj) * nx + i + di] : null; if (q) { de[j * nx + i] = q; break } } } }

/** Valores → nivel 0-9 por cuantiles (o por logaritmo si se pide). «.» es casilla sin dato. */
const niveles = (v, log) => {
  const xs = v.filter(x => x != null && x > 0).sort((a, b) => a - b), n = xs.length
  const lo = Math.log(xs[Math.floor(n * .02)] ?? 1), hi = Math.log(xs[Math.floor(n * .995)] ?? 2)
  const rango = x => { let a = 0, b = n; while (a < b) { const m = (a + b) >> 1; if (xs[m] < x) a = m + 1; else b = m } return a / n }
  return v.map(x => x == null ? '.' : x <= 0 ? '0' : String(Math.max(0, Math.min(9, Math.floor((log ? (Math.log(x) - lo) / (hi - lo) : rango(x)) * 9.99))))).join('')
}
const porMuni = f => de.map(p => p ? f(p) : null)
/** Puntos sueltos (estaciones, yacimientos…) → peso por casilla, repartido en su entorno. */
const porPuntos = (ps, radio = 1.6) => {
  const v = de.map(p => p ? 0 : null)
  for (const [x, y, w = 1] of ps) {
    const fi = (x - X0) / PASO - .5, fj = (y - Y0) / PASO - .5, R = Math.ceil(radio * 2)
    for (let j = Math.round(fj) - R; j <= Math.round(fj) + R; j++) for (let i = Math.round(fi) - R; i <= Math.round(fi) + R; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= ny || v[j * nx + i] == null) continue
      const g = Math.exp(-((i - fi) ** 2 + (j - fj) ** 2) / (2 * (radio / 2) ** 2)); if (g > .03) v[j * nx + i] += w * g
    }
  }
  return v
}
const intenta = (f) => { try { return f() } catch (e) { console.log('mapa de la portada:', e.message); return null } }
const paro = intenta(() => lee('public/poblacion/data/paro.json').m), pres = intenta(() => {
  const o = {}, norm = s => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''); const id = new Map(orden.map(([c, m]) => [c.slice(0, 2) + norm(m[0]), c]))
  for (const m of lee('public/presupuestos/data/presupuestos.json').munis) { const c = id.get(m[1] + norm(m[0])); if (c && m[2]) o[c] = (m[3] / m[2]) * 1000 }
  return o
})
const nac = lee('public/poblacion/data/municipios.json'), i0 = 0, iN = nac.years.length - 1
const capas = [
  { id: 'todo', tema: 'poblacion', texto: 'Cada punto brilla según la gente que vive ahí', menos: 'casi nadie', mas: 'las ciudades', v: () => niveles(porMuni(p => p.km2 ? ult(nac.m[p.id] ?? ['', [0]]) / p.km2 : null), true) },
  { id: 'gente', tema: 'poblacion', texto: `Dónde ha crecido la población desde ${nac.years[i0]}`, menos: 'se vacía', mas: 'crece', v: () => niveles(porMuni(p => { const m = nac.m[p.id]?.[1]; return m?.[i0] && m[iN] ? m[iN] / m[i0] : null })) },
  { id: 'economia', tema: 'poblacion', texto: 'Paro registrado por cada cien vecinos', menos: 'menos', mas: 'más', v: () => paro && niveles(porMuni(p => { const x = paro[p.id]?.[0], h = ult(nac.m[p.id] ?? ['', [0]]); return x == null || !h ? null : (Math.abs(x) / h) * 100 })) },
  { id: 'publico', tema: 'presupuestos', texto: 'Lo que presupuesta cada ayuntamiento por vecino', menos: 'menos', mas: 'más', v: () => pres && niveles(porMuni(p => pres[p.id] ?? null)) },
  { id: 'territorio', tema: 'agua', texto: 'El agua que guardan hoy los embalses', menos: 'sin embalses', mas: 'los más llenos', v: () => niveles(porPuntos(lee('src/agua/data/snapshot.json').reservoirs.map(r => [r.x, r.y, r.a]), 2.4), true) },
  { id: 'movilidad', tema: 'gasolineras', texto: 'Las gasolineras dibujan la red de carreteras', menos: 'ninguna cerca', mas: 'muchas', v: () => { const g = lee('public/gasolineras/data/hoy.json'), a = g.cols.indexOf('lat'), o = g.cols.indexOf('lon'); return niveles(porPuntos(g.rows.map(r => [r[o], r[a]]), 1.2), true) } },
  { id: 'ocio', tema: 'historia', texto: 'Dónde hay yacimientos prehistóricos documentados', menos: 'ninguno', mas: 'muchos', v: () => niveles(porPuntos(lee('public/historia/data/yacimientos.json').yacimientos.map(y => [y.lon, y.lat]), 1.8), true) },
].map(({ v, ...c }) => ({ ...c, v: intenta(v) })).filter(c => c.v)
writeFileSync(ruta('public/buscar/mapa.json'), JSON.stringify({ x0: X0, y0: Y0, paso: PASO, nx, ny, capas }))
console.log(`Índice: ${Object.keys(indice).length} temas, ${Object.values(indice).flat().length} secciones · ${orden.length} municipios · ${capas.length} capas, ${de.filter(Boolean).length} casillas`)
