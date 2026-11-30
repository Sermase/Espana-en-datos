import { useMemo, useState } from 'react'
import { nf } from '../graficos'
import { vivo } from './reparto'

type P = { id: string; nombre: string; color: string | null }
const FILAS = 10, R0 = 0.42

/** Asientos del hemiciclo: filas concéntricas con asientos proporcionales al radio, ordenados por ángulo de izquierda a derecha. */
function asientos(n: number) {
  const rs = Array.from({ length: FILAS }, (_, i) => R0 + (1 - R0) * i / (FILAS - 1))
  const suma = rs.reduce((a, b) => a + b, 0)
  const cuantos = rs.map(r => Math.floor(n * r / suma))
  let falta = n - cuantos.reduce((a, b) => a + b, 0)
  for (let i = FILAS - 1; falta > 0; i = (i - 1 + FILAS) % FILAS, falta--) cuantos[i]++
  const out: { x: number; y: number; a: number; r: number }[] = []
  rs.forEach((r, i) => { const k = cuantos[i]; for (let j = 0; j < k; j++) { const a = Math.PI - (Math.PI * j) / (k - 1); out.push({ x: r * Math.cos(a), y: r * Math.sin(a), a, r }) } })
  return { puntos: out.sort((p, q) => q.a - p.a || p.r - q.r), radio: (Math.PI * rs[0]) / (cuantos[0] - 1) * 0.36 }
}
const LAY = asientos(350)

/**
 * El Congreso en 350 puntos. Los partidos van siempre en el mismo orden; al cambiar de reparto, cada asiento
 * cambia de color en una ola de izquierda a derecha. Tocar un partido lo resalta.
 */
export function Hemiciclo({ partidos, escanos, sel, onSel, titulo }: { partidos: P[]; escanos: number[]; sel: string | null; onSel: (id: string | null) => void; titulo: string }) {
  const [ojo, setOjo] = useState<string | null>(null)
  const dueño = useMemo(() => { const d: number[] = []; escanos.forEach((e, i) => { for (let k = 0; k < e; k++) d.push(i) }); return d }, [escanos])
  const foco = ojo ?? sel
  const fi = partidos.findIndex(p => p.id === foco)
  const W = 2.2, H = 1.16
  return (
    <figure className="hemi" aria-label={titulo}>
      <svg viewBox={`${-W / 2} ${-1.08} ${W} ${H}`} role="img" aria-label={`${titulo}: ${partidos.map((p, i) => `${p.nombre} ${escanos[i]}`).filter((_, i) => escanos[i] > 0).join(', ')}`}>
        <line x1="0" y1={-1.06} x2="0" y2={-R0 + 0.06} className="hemi-176" />
        {LAY.puntos.map((s, k) => { const i = dueño[k], p = partidos[i]; return (
          <circle key={k} cx={s.x} cy={-s.y} r={LAY.radio} fill={vivo(p?.color ?? null)} opacity={fi < 0 || fi === i ? 1 : 0.18}
            style={{ transitionDelay: `${Math.round(k * 1.6)}ms` }} onMouseEnter={() => setOjo(p.id)} onMouseLeave={() => setOjo(null)} onClick={() => onSel(sel === p.id ? null : p.id)} />
        ) })}
        <text x="0" y={-0.2} className="hemi-n">{fi >= 0 ? nf(escanos[fi]) : '350'}</text>
        <text x="0" y={-0.06} className="hemi-l">{fi >= 0 ? partidos[fi].nombre : 'escaños · mayoría, 176'}</text>
      </svg>
      <ul className="hemi-ley">
        {partidos.map((p, i) => escanos[i] > 0 && (
          <li key={p.id}><button className={sel === p.id ? 'is-on' : ''} onClick={() => onSel(sel === p.id ? null : p.id)} onMouseEnter={() => setOjo(p.id)} onMouseLeave={() => setOjo(null)}>
            <i style={{ background: vivo(p.color) }} />{p.nombre}<b>{escanos[i]}</b></button></li>
        ))}
      </ul>
    </figure>
  )
}
