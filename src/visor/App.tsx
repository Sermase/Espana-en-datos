import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Car, Expand, Minimize, Plane, RefreshCw, TrainFront, TramFront, X } from 'lucide-react'
import { cuandoVisible, fondo } from '../mapa-base'
import provRaw from '../provincias.json'
import { nf } from '../graficos'
import {
  ALTURAS, CATS, CERCANIAS, RETRASO, SENTIDO, categoria, colorAltura, colorRetraso, haceMin, leer, texto,
  type Aviones, type Carreteras, type Cat, type Estaciones, type Incidencia, type Lectura, type Trenes,
} from './capas'

type Capa = 'trenes' | 'cercanias' | 'carreteras' | 'aviones'
const CAPAS: { id: Capa; n: string; icon: typeof Car }[] = [
  { id: 'trenes', n: 'Trenes', icon: TrainFront },
  { id: 'cercanias', n: 'Cercanías', icon: TramFront },
  { id: 'carreteras', n: 'Carreteras', icon: Car },
  { id: 'aviones', n: 'Aviones', icon: Plane },
]
type Ficha = { titulo: string; filas: [string, string][]; nota?: string; enlace?: [string, string] }
const PENINSULA: L.LatLngBoundsExpression = [[35.9, -9.4], [43.85, 4.4]]
const CANARIAS: L.LatLngBoundsExpression = [[27.6, -18.2], [29.5, -13.3]]
const esMovil = () => window.innerWidth < 760
const avion = (c: string, rumbo: number) => `<svg viewBox="-12 -12 24 24" width="20" height="20" style="transform:rotate(${rumbo}deg)"><path d="M0-10 L2-3 L9 1 L9 3 L2 1 L1.5 7 L4 9 L4 10 L0 9 L-4 10 L-4 9 L-1.5 7 L-2 1 L-9 3 L-9 1 L-2-3 Z" fill="${c}" stroke="#03090f" stroke-width="1"/></svg>`

function inicial(): Set<Capa> {
  const h = location.hash.slice(1) as Capa
  if (CAPAS.some(c => c.id === h)) return new Set([h])
  return new Set<Capa>(['trenes', 'carreteras', 'aviones'])
}

export default function App() {
  const el = useRef<HTMLDivElement>(null), map = useRef<L.Map | null>(null)
  const grupos = useRef<Record<Capa, L.LayerGroup> | null>(null)
  const [on, setOn] = useState<Set<Capa>>(inicial)
  const [tr, setTr] = useState<Lectura<Trenes> | null>(null)
  const [ca, setCa] = useState<Lectura<Carreteras> | null>(null)
  const [av, setAv] = useState<Lectura<Aviones> | null>(null)
  const [est, setEst] = useState<Estaciones | null>(null)
  const [cats, setCats] = useState<Set<Cat>>(new Set(CATS.map(c => c.id).filter(c => c !== 'obras')))
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [pantalla, setPantalla] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [, tick] = useState(0)

  const cargar = useCallback(async () => {
    setCargando(true)
    const [a, b, c] = await Promise.all([leer<Trenes>('trenes'), leer<Carreteras>('carreteras'), leer<Aviones>('aviones')])
    if (a) setTr(a); if (b) setCa(b); if (c) setAv(c)
    setCargando(false)
  }, [])
  useEffect(() => {
    cargar(); fetch('./data/estaciones.json').then(r => r.json()).then(setEst, () => {})
    const t = setInterval(cargar, 120000), u = setInterval(() => tick(x => x + 1), 30000)
    return () => { clearInterval(t); clearInterval(u) }
  }, [cargar])

  // mapa
  useEffect(() => {
    const m = L.map(el.current!, { zoomControl: false, preferCanvas: true, minZoom: 4, maxZoom: 17, zoomSnap: 0.25, worldCopyJump: false })
    map.current = m
    m.setView([40.2, -3.7], 6)
    cuandoVisible(m, () => m.fitBounds(PENINSULA, { padding: esMovil() ? [4, 4] : [20, 20] }))
    fondo(m)
    if (!esMovil()) L.control.zoom({ position: 'bottomright' }).addTo(m)
    L.geoJSON(provRaw as never, { interactive: false, style: { color: '#7fefff', weight: 0.6, opacity: 0.35, fill: false } }).addTo(m)
    m.createPane('aviones'); m.getPane('aviones')!.style.zIndex = '630'
    grupos.current = { trenes: L.layerGroup(), cercanias: L.layerGroup(), carreteras: L.layerGroup(), aviones: L.layerGroup() }
    m.on('click', () => setFicha(null))
    const onFs = () => setPantalla(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFs)
    return () => { document.removeEventListener('fullscreenchange', onFs); m.remove(); map.current = null }
  }, [])

  // capas visibles
  useEffect(() => {
    const m = map.current, g = grupos.current; if (!m || !g) return
    for (const c of CAPAS) { const v = on.has(c.id); if (v && !m.hasLayer(g[c.id])) g[c.id].addTo(m); if (!v && m.hasLayer(g[c.id])) m.removeLayer(g[c.id]) }
  }, [on])

  const nombre = useCallback((cod: string) => est?.est[cod]?.[0] ?? est?.est[cod?.replace(/^0+/, '')]?.[0] ?? null, [est])

  // trenes y cercanías
  useEffect(() => {
    const g = grupos.current; if (!g || !tr) return
    g.trenes.clearLayers(); g.cercanias.clearLayers()
    const rend = L.canvas({ tolerance: esMovil() ? 10 : 4 })
    for (const t of tr.d.largos) {
      const [num, la, lo, ret, ant, sig, hora, ori, des] = t
      const tipo = est?.tipo[num] ?? est?.tipo[num.replace(/^0+/, '')] ?? 'Tren'
      L.circleMarker([la, lo], { renderer: rend, radius: 6.5, weight: 1.5, color: '#03090f', fillColor: colorRetraso(ret), fillOpacity: 1 })
        .on('click', e => { L.DomEvent.stopPropagation(e); setFicha({ titulo: `${tipo} ${num}`, filas: [
          ['Recorrido', `${nombre(ori) ?? ori} → ${nombre(des) ?? des}`],
          ['Retraso', ret == null ? 'sin dato' : ret <= 0 ? 'a su hora' : `${ret} min`],
          ['Viene de', nombre(ant) ?? ant], ['Siguiente parada', `${nombre(sig) ?? sig}${hora ? ` (${hora})` : ''}`],
        ], nota: 'Posición y retraso que publica Renfe para sus trenes de larga y media distancia.' }) })
        .addTo(g.trenes)
    }
    for (const [linea, la, lo, num] of tr.d.cerc) {
      L.circleMarker([la, lo], { renderer: rend, radius: 4, weight: 1, color: '#03090f', fillColor: CERCANIAS, fillOpacity: 0.95 })
        .on('click', e => { L.DomEvent.stopPropagation(e); setFicha({ titulo: `Cercanías ${linea}`, filas: [['Tren', num]], nota: 'Posición de Renfe (GTFS Realtime). Solo los trenes que mandan su posición.' }) })
        .addTo(g.cercanias)
    }
  }, [tr, est, nombre])

  // carreteras
  const visibles = useMemo(() => (ca?.d.inc ?? []).filter(i => cats.has(categoria(i))), [ca, cats])
  useEffect(() => {
    const g = grupos.current; if (!g) return
    g.carreteras.clearLayers()
    const rend = L.canvas({ tolerance: esMovil() ? 10 : 4 })
    const orden: Cat[] = ['obras', 'otras', 'obstaculo', 'tiempo', 'retencion', 'accidente', 'corte']
    const fichaInc = (i: Incidencia): Ficha => ({ titulo: `${i.v ?? 'Carretera'}${i.km ? `, km ${nf(i.km[0], 1)}${i.km[1] !== i.km[0] ? `–${nf(i.km[1], 1)}` : ''}` : ''}`, filas: [
      ['Qué pasa', texto(i)], ['Dónde', [i.m, i.p].filter(Boolean).join(', ')], ...(i.dir && SENTIDO[i.dir] ? [['Sentido', SENTIDO[i.dir]] as [string, string]] : []),
      ...(i.desde ? [['Desde', new Date(i.desde).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: new Date(i.desde).getFullYear() === new Date().getFullYear() ? undefined : 'numeric', hour: '2-digit', minute: '2-digit' })] as [string, string]] : []),
    ], nota: 'Incidencia publicada por la DGT. Cataluña y País Vasco no van en este servicio.' })
    for (const i of [...visibles].sort((a, b) => orden.indexOf(categoria(a)) - orden.indexOf(categoria(b)))) {
      const cat = categoria(i), c = CATS.find(x => x.id === cat)!.c
      const clic = (e: L.LeafletMouseEvent) => { L.DomEvent.stopPropagation(e); setFicha(fichaInc(i)) }
      if (i.xy.length === 2 && (i.xy[0][0] !== i.xy[1][0] || i.xy[0][1] !== i.xy[1][1])) L.polyline(i.xy, { renderer: rend, color: c, weight: cat === 'obras' ? 3 : 5, opacity: 0.9 }).on('click', clic).addTo(g.carreteras)
      L.circleMarker(i.xy[0], { renderer: rend, radius: cat === 'obras' || cat === 'obstaculo' || cat === 'otras' ? 3.5 : 6, weight: 1.5, color: '#03090f', fillColor: c, fillOpacity: 1 }).on('click', clic).addTo(g.carreteras)
    }
  }, [visibles])

  // aviones: solo los del encuadre, con su silueta girada según el rumbo
  useEffect(() => {
    const m = map.current, g = grupos.current; if (!m || !g || !av) return
    const pinta = () => {
      g.aviones.clearLayers()
      const b = m.getBounds().pad(0.1), z = m.getZoom()
      const rend = L.canvas({ pane: 'aviones' })
      for (const a of av.d.av) {
        const [hex, vuelo, matr, tipo, alt, vel, rumbo, la, lo] = a
        if (!b.contains([la, lo])) continue
        const clic = (e: L.LeafletMouseEvent) => { L.DomEvent.stopPropagation(e); setFicha({ titulo: vuelo || matr || hex.toUpperCase(), filas: [
          ['Avión', [tipo, matr].filter(Boolean).join(' · ') || '—'],
          ['Altura', alt === 'ground' ? 'en tierra' : alt == null ? 'sin dato' : `${nf(Math.round(alt * 0.3048 / 10) * 10)} m (${nf(alt)} pies)`],
          ['Velocidad', vel == null ? 'sin dato' : `${nf(Math.round(vel * 1.852))} km/h`], ['Rumbo', rumbo == null ? '—' : `${rumbo}°`],
        ], nota: 'Posición por ADS-B de la red abierta adsb.lol. No salen los aviones sin transpondedor visible.', enlace: [`https://globe.adsb.lol/?icao=${hex}`, 'Ver su recorrido en adsb.lol'] }) }
        if (z >= 6.5) L.marker([la, lo], { pane: 'aviones', icon: L.divIcon({ className: 'vs-avion', html: avion(colorAltura(alt), rumbo ?? 0), iconSize: [20, 20], iconAnchor: [10, 10] }) }).on('click', clic).addTo(g.aviones)
        else L.circleMarker([la, lo], { renderer: rend, pane: 'aviones', radius: 3, weight: 0, fillColor: colorAltura(alt), fillOpacity: 0.95 }).on('click', clic).addTo(g.aviones)
      }
    }
    pinta(); m.on('moveend', pinta)
    return () => { m.off('moveend', pinta) }
  }, [av])

  const conmuta = (c: Capa) => { const s = new Set(on); if (s.has(c)) s.delete(c); else s.add(c); setOn(s); history.replaceState(null, '', s.size === 1 ? `#${[...s][0]}` : location.pathname) }
  const pantallaCompleta = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen() } catch { /* el marco no lo deja */ } }
  const cuenta: Record<Capa, number | null> = { trenes: tr?.d.largos.length ?? null, cercanias: tr?.d.cerc.length ?? null, carreteras: ca ? visibles.length : null, aviones: av?.d.av.length ?? null }
  const lect = [tr, ca, av].filter(Boolean) as Lectura<{ fecha: string }>[]
  const masVieja = lect.length ? lect.map(x => x.d.fecha).sort()[0] : null
  const directo = lect.length > 0 && lect.every(x => x.directo)

  return (
    <main className="visor">
      <div ref={el} className="vs-mapa" role="application" aria-label="Mapa en directo de trenes, carreteras y aviones" />
      <header className="vs-barra">
        <a className="home-link" href="../index.html">España en datos</a>
        <h1>Ahora mismo</h1>
        <p className={`vs-hora ${directo ? 'is-directo' : ''}`} aria-live="polite">
          {masVieja ? <>{directo ? <i className="vs-punto" aria-hidden /> : null}{directo ? 'En directo' : 'Copia guardada'} · {haceMin(masVieja)}</> : 'Cargando…'}
          <button onClick={cargar} aria-label="Actualizar" className={cargando ? 'is-girando' : ''}><RefreshCw size={14} /></button>
        </p>
      </header>
      <nav className="vs-capas" aria-label="Capas">
        {CAPAS.map(c => <button key={c.id} className={on.has(c.id) ? 'is-on' : ''} aria-pressed={on.has(c.id)} onClick={() => conmuta(c.id)}>
          <c.icon size={16} />{c.n}{cuenta[c.id] != null && <span>{nf(cuenta[c.id]!)}</span>}
        </button>)}
      </nav>
      <div className="vs-herr">
        <button onClick={pantallaCompleta} aria-label={pantalla ? 'Salir de pantalla completa' : 'Pantalla completa'}>{pantalla ? <Minimize size={18} /> : <Expand size={18} />}</button>
        <button onClick={() => map.current?.flyToBounds(PENINSULA, { duration: 0.8 })}>Península</button>
        <button onClick={() => map.current?.flyToBounds(CANARIAS, { duration: 0.8 })}>Canarias</button>
      </div>
      <details className="vs-leyenda" open={!esMovil()}><summary>Leyenda</summary>
        {on.has('trenes') && <div><b>Trenes</b>{RETRASO.map(r => <span key={r.n}><i style={{ background: r.c }} />{r.n}</span>)}</div>}
        {on.has('cercanias') && <div><b>Cercanías</b><span><i style={{ background: CERCANIAS }} />Tren con posición</span></div>}
        {on.has('carreteras') && <div><b>Carreteras</b>{CATS.map(c => <button key={c.id} className={cats.has(c.id) ? 'is-on' : ''} aria-pressed={cats.has(c.id)} onClick={() => { const s = new Set(cats); if (s.has(c.id)) s.delete(c.id); else s.add(c.id); setCats(s) }}><i style={{ background: c.c }} />{c.n}</button>)}</div>}
        {on.has('aviones') && <div><b>Aviones</b>{ALTURAS.map(a => <span key={a.n}><i style={{ background: a.c }} />{a.n}</span>)}</div>}
      </details>
      {ficha && <section className="vs-ficha" role="dialog" aria-label={ficha.titulo}>
        <button className="vs-cerrar" onClick={() => setFicha(null)} aria-label="Cerrar"><X size={18} /></button>
        <h2>{ficha.titulo}</h2>
        <dl>{ficha.filas.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {ficha.enlace && <a href={ficha.enlace[0]} target="_blank" rel="noopener">{ficha.enlace[1]}</a>}
        {ficha.nota && <p>{ficha.nota}</p>}
      </section>}
      {tr && on.has('trenes') && tr.d.avisos.length > 0 && !ficha && <details className="vs-avisos">
        <summary>{nf(tr.d.avisos.length)} avisos de Renfe</summary>
        <ul>{tr.d.avisos.slice(0, 40).map((a, i) => <li key={i}>{a}</li>)}</ul>
      </details>}
      <p className="vs-fuentes">Renfe (CC BY 4.0) · DGT, Punto de Acceso Nacional (CC BY) · aviones: adsb.lol (ODbL) · {directo ? 'se actualiza cada 10 minutos o así' : 'sin conexión con el directo: es la última copia guardada'}</p>
    </main>
  )
}
