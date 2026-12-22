import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, Expand, Pause, Play, TrendingUp } from 'lucide-react'
import { AREAS, TEMAS, type Tema } from '../temas'
import { cifras, cifrasHoy, FUENTE, type Vivo } from '../portada/Portada'
import { ICONO } from '../iconos'
import { Micro } from '../portada/Micro'
import { CountUp } from '../graficos/CountUp'

/**
 * Pantalla de datos: va pasando, tema a tema, la cifra principal de España en datos a pantalla completa, con su
 * micrográfico y la hora. Pensada para un marco de fotos, una tele o un widget. Modos por el hash:
 * #widget (compacto, sin reloj grande), o el id de un área (#economia, #territorio…) para enseñar solo esa.
 * Se renueva sola: «lo de hoy» cada 10 minutos y la página entera cada 3 horas, para coger los datos nuevos.
 */
const SEG = 12
const modo = location.hash.slice(1)
const widget = modo === 'widget'
const area = AREAS.find(a => a.id === modo)?.id ?? null
// dentro de otra página (un iframe: el panel del marco): sin reloj propio (ya lo pone la página de fuera), sin fondo y llenando la caja
const enMarco = (() => { try { return window.self !== window.top } catch { return true } })()
const incrustado = widget || enMarco
if (incrustado) document.documentElement.classList.add('is-transparente')

type Diapo = { t: Tema; cs: { n: number; f: (v: number) => string; l: string }[] }
const barajar = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[b[i], b[j]] = [b[j], b[i]] } return b }

function useReloj() {
  const [d, setD] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setD(new Date()), 15000); return () => clearInterval(t) }, [])
  return d
}

export default function App() {
  const sinMov = useReducedMotion()
  const [vivo, setVivo] = useState<Vivo | null>(null)
  useEffect(() => {
    const pide = () => fetch('../hoy/data/cinta.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => v && setVivo(v), () => {})
    pide()
    const a = setInterval(pide, 10 * 60000), b = setTimeout(() => location.reload(), 3 * 3600000)
    return () => { clearInterval(a); clearTimeout(b) }
  }, [])

  const orden = useMemo(() => barajar(TEMAS.filter(t => t.ruta && t.id !== 'visor' && (!area || t.area === area)).map(t => t.id)), [])
  const diapos: Diapo[] = useMemo(() => orden.map(id => TEMAS.find(t => t.id === id)!).map(t => ({ t, cs: (t.id === 'hoy' ? cifrasHoy(vivo) : cifras(t.id)).filter(c => Number.isFinite(c.n)) })).filter(d => d.cs.length > 0), [orden, vivo])

  const [i, setI] = useState(0), [pausa, setPausa] = useState(false), [vista, setVista] = useState(false), [mando, setMando] = useState(false)
  const [desliz, setDesliz] = useState<[number, number]>([0, 0])
  const n = diapos.length, d = diapos[n ? i % n : 0]
  const ir = useCallback((k: number) => { setI(x => (x + k + n) % n); setDesliz([Math.round((Math.random() - .5) * 16), Math.round((Math.random() - .5) * 12)]) }, [n])
  useEffect(() => { if (pausa || !n) return; const t = setTimeout(() => ir(1), SEG * 1000); return () => clearTimeout(t) }, [i, pausa, n, ir])
  useEffect(() => { setVista(false); const t = setTimeout(() => setVista(true), 80); return () => clearTimeout(t) }, [i])

  // mandos: aparecen al mover el ratón o tocar, y se esconden solos
  const esconde = useRef<number>(0)
  const muestra = () => { setMando(true); clearTimeout(esconde.current); esconde.current = window.setTimeout(() => setMando(false), 3500) }
  // pantalla siempre encendida mientras se ve (si el navegador lo permite)
  const lock = useRef<WakeLockSentinel | null>(null)
  const despierta = async () => { try { lock.current ??= await navigator.wakeLock?.request('screen') ?? null } catch { /* no se puede */ } }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') ir(1); else if (e.key === 'ArrowLeft') ir(-1); else if (e.key === ' ') setPausa(p => !p) }
    const v = () => { if (document.visibilityState === 'visible' && lock.current) { lock.current = null; despierta() } }
    addEventListener('keydown', k); document.addEventListener('visibilitychange', v)
    return () => { removeEventListener('keydown', k); document.removeEventListener('visibilitychange', v) }
  }, [ir])
  const completa = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen() } catch { /* el marco no lo deja */ } }

  const reloj = useReloj()
  if (!d) return <main className="pantalla"><p className="pa-vacia">Cargando datos…</p></main>
  const a = AREAS.find(x => x.id === d.t.area)!
  const Ico = ICONO[d.t.id] ?? TrendingUp
  const [p, ...resto] = d.cs
  const estilo = { '--c': d.t.color, '--a': a.color } as CSSProperties

  return (
    <main className={`pantalla ${widget ? 'is-widget' : ''} ${incrustado ? 'is-incrustado' : ''}`} style={estilo} onPointerMove={muestra}
      onClick={() => { despierta(); muestra(); ir(1) }} aria-live="polite">
      <div className="pa-fondo" aria-hidden><i /><i /></div>
      {!incrustado && <header className="pa-arriba">
        <span className="pa-marca">España en datos</span>
        <span className="pa-reloj"><b>{reloj.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</b><span>{reloj.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</span></span>
      </header>}
      <AnimatePresence mode="wait">
        <motion.section key={`${d.t.id}-${i}`} className={`pa-diapo ${vista ? 'is-vista' : ''}`}
          initial={sinMov ? { opacity: 0 } : { opacity: 0, y: 18, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)', x: desliz[0], translateY: desliz[1] }}
          exit={sinMov ? { opacity: 0 } : { opacity: 0, y: -14, filter: 'blur(6px)' }} transition={{ duration: sinMov ? .2 : .7, ease: [.22, 1, .36, 1] }}>
          <div className="pa-texto">
            <p className="pa-tema"><Ico size={widget ? 18 : 26} aria-hidden /><span>{d.t.nombre}</span><em>{a.nombre}</em></p>
            <p className="pa-cifra"><CountUp value={p.n} fmt={p.f} /></p>
            <p className="pa-que">{p.l}</p>
            {resto.length > 0 && <ul className="pa-resto">{resto.slice(0, widget ? 1 : 2).map((c, k) => <li key={k}><b>{c.f(c.n)}</b>{c.l}</li>)}</ul>}
          </div>
          <div className="pa-dibujo"><Micro id={d.t.id} c={d.t.color} /></div>
          {!widget && <p className="pa-lema">{d.t.lema}</p>}
        </motion.section>
      </AnimatePresence>
      <footer className="pa-abajo">
        <span className="pa-fuente">{FUENTE[d.t.id] ?? 'Datos oficiales'}</span>
        <span className="pa-puntos" aria-hidden>{diapos.map((_, k) => <i key={k} className={k === i % n ? 'is-on' : ''} />)}</span>
      </footer>
      {!pausa && <div className="pa-tiempo" key={`t${i}`} style={{ animationDuration: `${SEG}s` }} aria-hidden />}
      <nav className={`pa-mando ${mando ? 'is-on' : ''}`} onClick={e => e.stopPropagation()} aria-label="Controles">
        <button onClick={() => ir(-1)} aria-label="Anterior"><ChevronLeft size={22} /></button>
        <button onClick={() => setPausa(x => !x)} aria-label={pausa ? 'Seguir' : 'Pausar'}>{pausa ? <Play size={20} /> : <Pause size={20} />}</button>
        <button onClick={() => ir(1)} aria-label="Siguiente"><ChevronRight size={22} /></button>
        {!widget && <button onClick={completa} aria-label="Pantalla completa"><Expand size={19} /></button>}
        {d.t.ruta && <a href={`.${d.t.ruta}`} aria-label={`Abrir ${d.t.nombre}`}>Abrir el tema</a>}
      </nav>
    </main>
  )
}
