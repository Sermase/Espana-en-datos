import { useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { Sparkles } from 'lucide-react'
import './curiosidades.css'

const VISTAS = 4
/** Cada sección del tema empieza por una frase distinta, para no repetir siempre las mismas. */
const salida = (n: number) => { const h = location.hash; let s = 0; for (let i = 0; i < h.length; i++) s = (s * 31 + h.charCodeAt(i)) >>> 0; return n > VISTAS ? s % n : 0 }

/** Bloque de «¿Sabías que…?»: frases sacadas del propio dato (nunca escritas a mano para un caso concreto). Enseña cuatro; el resto, a un toque. */
export function Curiosidades({ items, enlaces, titulo = 'Curiosidades' }: { items: (ReactNode | null | false | undefined)[]; enlaces?: { n: string; u: string }[]; titulo?: string }) {
  const ok = items.filter(Boolean), [todas, setTodas] = useState(false)
  if (!ok.length && !enlaces?.length) return null
  const k = salida(ok.length), orden = ok.map((_, i) => (i + k) % ok.length), ver = todas || ok.length <= VISTAS + 1 ? orden : orden.slice(0, VISTAS)
  return (
    <section className="curios">
      <h3><Sparkles size={15} aria-hidden /> {titulo}</h3>
      <ul>{ver.map((j, i) => <motion.li key={j} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * (i % VISTAS), duration: 0.35 }}>{ok[j]}</motion.li>)}</ul>
      {ver.length < ok.length && <button className="curios-mas" onClick={() => setTodas(true)}>Ver {ok.length - ver.length} más</button>}
      {enlaces && enlaces.length > 0 && <p className="curios-links">{enlaces.map(e => <a key={e.u} href={e.u} target="_blank" rel="noopener noreferrer">{e.n} ↗</a>)}</p>}
    </section>
  )
}
