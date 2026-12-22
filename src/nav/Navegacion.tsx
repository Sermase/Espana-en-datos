import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as Tecla } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, LayoutGrid, MapPin, Search, X } from 'lucide-react'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/oxanium/latin-400.css'
import '@fontsource/oxanium/latin-500.css'
import '@fontsource/oxanium/latin-600.css'
import '@fontsource/oxanium/latin-700.css'
import { AREAS, TEMAS, type Tema } from '../temas'
import { ICONO } from '../iconos'
import indiceRaw from '../generado/indice.json'
import { CLAVES } from './claves'
import './nav.css'

/**
 * La navegación común a todas las páginas: el enlace a la portada, el buscador (temas, secciones y municipios; se abre
 * con «/» o Ctrl+K) y, al final de cada tema, los demás de su área. `Migas` va en la cabecera de cada tema.
 */
const indice = indiceRaw as unknown as Record<string, [string, string][]>
/** Las capas de Agua no son secciones de App.tsx con nombre: van a mano y abren la página. */
const ABIERTOS = TEMAS.filter(t => t.ruta)
const partes = location.pathname.split('/').filter(p => p && p !== 'index.html')
const actual = TEMAS.find(t => t.id === partes[partes.length - 1])
const enPagina = !!actual || ['acerca', 'datos', 'pantalla'].includes(partes[partes.length - 1])
const base = enPagina ? '../' : './'
const href = (t: Tema, hash = '') => `${base}${t.id}/index.html${hash ? '#' + hash : ''}`
/** Páginas a pantalla completa: sin pie. */
const LLENAS = ['agua', 'gasolineras', 'poblacion', 'visor']

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9+ ]/g, ' ').replace(/\s+/g, ' ').trim()
type Res = { k: string; tipo: 'tema' | 'seccion' | 'municipio'; n: string; d: string; t: Tema; url: string }
type Ficha = Res & { nn: string; todo: string }
const FICHAS: Ficha[] = ABIERTOS.flatMap(t => [
  { k: t.id, tipo: 'tema' as const, n: t.nombre, d: t.lema, t, url: href(t), nn: norm(t.nombre), todo: norm(`${t.nombre} ${CLAVES[t.id] ?? ''} ${t.lema}`) },
  ...(indice[t.id] ?? []).map(([id, n]) => ({ k: `${t.id}#${id}`, tipo: 'seccion' as const, n, d: t.nombre, t, url: href(t, id), nn: norm(n), todo: norm(`${n} ${t.nombre} ${CLAVES[`${t.id}#${id}`] ?? ''}`) })),
])
/** Todas las palabras tienen que estar; puntúa más el nombre que las palabras clave, y el principio más que el medio. */
function busca(q: string): Res[] {
  const ps = norm(q).split(' ').filter(p => p && !['de', 'la', 'el', 'en', 'los', 'las', 'del', 'y'].includes(p))
  if (!ps.length) return []
  const out: { f: Ficha; s: number }[] = []
  for (const f of FICHAS) {
    let s = 0
    for (const p of ps) {
      const pal = f.todo.split(' ')
      if (f.nn.split(' ').includes(p)) s += 12
      else if (f.nn.startsWith(p)) s += 10
      else if (f.nn.includes(' ' + p)) s += 8
      else if (pal.includes(p)) s += 7
      else if (p.length > 2 && pal.some(x => x.startsWith(p))) s += 4
      else { s = -1; break }
    }
    if (s > 0) out.push({ f, s: s + (f.tipo === 'tema' ? 1.5 : 0) })
  }
  return out.sort((a, b) => b.s - a.s).slice(0, 8).map(o => o.f)
}

const PROV: Record<string, string> = { '01': 'Álava', '02': 'Albacete', '03': 'Alicante', '04': 'Almería', '05': 'Ávila', '06': 'Badajoz', '07': 'Illes Balears', '08': 'Barcelona', '09': 'Burgos', 10: 'Cáceres', 11: 'Cádiz', 12: 'Castellón', 13: 'Ciudad Real', 14: 'Córdoba', 15: 'A Coruña', 16: 'Cuenca', 17: 'Girona', 18: 'Granada', 19: 'Guadalajara', 20: 'Gipuzkoa', 21: 'Huelva', 22: 'Huesca', 23: 'Jaén', 24: 'León', 25: 'Lleida', 26: 'La Rioja', 27: 'Lugo', 28: 'Madrid', 29: 'Málaga', 30: 'Murcia', 31: 'Navarra', 32: 'Ourense', 33: 'Asturias', 34: 'Palencia', 35: 'Las Palmas', 36: 'Pontevedra', 37: 'Salamanca', 38: 'Santa Cruz de Tenerife', 39: 'Cantabria', 40: 'Segovia', 41: 'Sevilla', 42: 'Soria', 43: 'Tarragona', 44: 'Teruel', 45: 'Toledo', 46: 'Valencia', 47: 'Valladolid', 48: 'Bizkaia', 49: 'Zamora', 50: 'Zaragoza', 51: 'Ceuta', 52: 'Melilla' }
let munis: Promise<[string, string, string][]> | null = null
const cargaMunis = () => munis ??= fetch(`${base}buscar/municipios.json`).then(r => r.ok ? r.json() : []).then((x: [string, string][]) => x.map(([id, n]) => [id, n, norm(n)] as [string, string, string])).catch(() => { munis = null; return [] })

export const abreBuscador = () => dispatchEvent(new Event('abre-buscador'))

function Buscador() {
  const [abierto, setAbierto] = useState(false), [q, setQ] = useState(''), [i, setI] = useState(0)
  const [ms, setMs] = useState<[string, string, string][]>([])
  const inp = useRef<HTMLInputElement>(null), caja = useRef<HTMLDivElement>(null), antes = useRef<Element | null>(null)
  useEffect(() => {
    const abre = () => { antes.current = document.activeElement; setQ(''); setI(0); setAbierto(true); cargaMunis().then(setMs) }
    const tecla = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) && !document.querySelector('.bq')) { e.preventDefault(); abre() }
    }
    addEventListener('abre-buscador', abre); addEventListener('keydown', tecla)
    return () => { removeEventListener('abre-buscador', abre); removeEventListener('keydown', tecla) }
  }, [])
  useEffect(() => {
    if (!abierto) return
    inp.current?.focus()
    const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = o; (antes.current as HTMLElement | null)?.focus?.() }
  }, [abierto])
  const res = useMemo<Res[]>(() => {
    const r = busca(q), n = norm(q)
    if (n.length < 3) return r
    const pob = TEMAS.find(t => t.id === 'poblacion')!
    const m = ms.filter(x => x[2].startsWith(n)).concat(ms.filter(x => !x[2].startsWith(n) && x[2].includes(' ' + n))).slice(0, 5)
      .map(([id, nom]): Res => ({ k: id, tipo: 'municipio', n: nom, d: `${PROV[id.slice(0, 2)] ?? ''} · población, paro y contratos`, t: pob, url: href(pob, `mapa-${id}`) }))
    // si se ha escrito el nombre entero de un municipio, va primero
    return m[0] && norm(m[0].n) === n ? [...m, ...r] : [...r, ...m]
  }, [q, ms])
  useEffect(() => { caja.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }) }, [i])
  if (!abierto) return null
  const cierra = () => setAbierto(false)
  const ir = (url: string) => {
    const u = new URL(url, location.href), misma = u.pathname === location.pathname
    location.href = u.href
    if (misma) location.reload() // las páginas leen la sección al abrir
  }
  const tecla = (e: Tecla) => {
    e.stopPropagation()
    if (e.key === 'Escape') { e.preventDefault(); cierra() }
    else if (e.key === 'ArrowDown' && res.length) { e.preventDefault(); setI((i + 1) % res.length) }
    else if (e.key === 'ArrowUp' && res.length) { e.preventDefault(); setI((i - 1 + res.length) % res.length) }
    else if (e.key === 'Enter' && res[i] && e.target === inp.current) { e.preventDefault(); ir(res[i].url) }
    else if (e.key === 'Tab') {
      const fs = [...caja.current!.querySelectorAll<HTMLElement>('input, a[href], button')], a = fs[0], z = fs[fs.length - 1]
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
    }
  }
  return createPortal(
    <div className="bq" onPointerDown={e => { if (e.target === e.currentTarget) cierra() }} onKeyDown={tecla}>
      <div className="bq-caja" role="dialog" aria-modal="true" aria-label="Buscar en España en datos" ref={caja}>
        <div className="bq-campo">
          <Search size={20} aria-hidden />
          <input ref={inp} value={q} onChange={e => { setQ(e.target.value); setI(0) }} placeholder="Tema, dato o municipio" enterKeyHint="go" autoComplete="off" spellCheck={false}
            role="combobox" aria-expanded={!!res.length} aria-controls="bq-res" aria-activedescendant={res[i] ? `bq-${i}` : undefined} aria-label="Buscar tema, dato o municipio" />
          <button onClick={cierra} aria-label="Cerrar el buscador"><X size={20} /></button>
        </div>
        {q.trim() ? (
          <ul id="bq-res" role="listbox" className="bq-res" aria-label="Resultados">
            {res.map((r, k) => { const Ico = r.tipo === 'municipio' ? MapPin : ICONO[r.t.id] ?? Search; return (
              <li key={r.k} role="option" id={`bq-${k}`} aria-selected={k === i} onPointerMove={() => k !== i && setI(k)} style={{ '--c': r.t.color } as CSSProperties}>
                <a href={r.url} tabIndex={-1} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); ir(r.url) }}><Ico size={18} aria-hidden /><span><b>{r.n}</b><small>{r.d}</small></span><ArrowRight size={16} aria-hidden /></a>
              </li>
            ) })}
            {!res.length && <li className="bq-nada">No hay nada con «{q.trim()}». Prueba con otra palabra: «luz», «alquiler», «pensiones» o el nombre de un municipio.</li>}
          </ul>
        ) : (
          <div className="bq-todo">
            {AREAS.map(a => { const ts = ABIERTOS.filter(t => t.area === a.id); return ts.length ? (
              <section key={a.id}><h2>{a.nombre}</h2>
                <ul>{ts.map(t => { const Ico = ICONO[t.id] ?? Search; return <li key={t.id} style={{ '--c': t.color } as CSSProperties}><a href={href(t)} aria-current={t.id === actual?.id ? 'page' : undefined}><Ico size={16} aria-hidden />{t.nombre}</a></li> })}</ul>
              </section>
            ) : null })}
          </div>
        )}
      </div>
    </div>, document.body)
}

/** Al final de cada tema: los demás de su área, para seguir sin volver a la portada. */
function Sigue() {
  if (!actual || LLENAS.includes(actual.id)) return null
  const a = AREAS.find(x => x.id === actual.area)!, ts = ABIERTOS.filter(t => t.area === a.id && t.id !== actual.id)
  return createPortal(
    <nav className="sigue" aria-label={`Más temas de ${a.nombre}`}>
      <h2>Más de {a.nombre}</h2>
      <ul>{ts.map(t => { const Ico = ICONO[t.id] ?? Search; return <li key={t.id} style={{ '--c': t.color } as CSSProperties}><a href={href(t)}><Ico size={18} aria-hidden /><span>{t.nombre}</span></a></li> })}
        <li><button onClick={abreBuscador}><LayoutGrid size={18} aria-hidden /><span>Todos los temas</span></button></li></ul>
    </nav>, document.body)
}

/** Cabecera común de los temas: vuelta a la portada y buscador. */
export function Migas() {
  const [listo, setListo] = useState(false)
  useEffect(() => { setListo(true) }, [])
  // en el móvil, la pestaña abierta tiene que verse aunque esté al final de la tira
  useEffect(() => { const t = setTimeout(() => { const on = document.querySelector<HTMLElement>('.menu .is-on'), m = on?.parentElement; if (on && m && m.scrollWidth > m.clientWidth) m.scrollLeft = on.offsetLeft - 24 }, 60); return () => clearTimeout(t) }, [])
  return <div className="migas">
    <a className="home-link" href={`${base}index.html`}>España en datos</a>
    <button className="mg-buscar" onClick={abreBuscador} aria-haspopup="dialog"><Search size={14} aria-hidden />Buscar<kbd aria-hidden>/</kbd></button>
    <Buscador />{listo && <Sigue />}
  </div>
}
export { Buscador }
