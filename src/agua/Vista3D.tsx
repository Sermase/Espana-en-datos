import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { Mapa3D, type Punto3D } from '../geo/Mapa3D'
import { data, fmt, fmtPct, pct } from './data'
import type { Sel } from './sel'

/**
 * Los embalses en holograma: una columna por embalse, tan alta como su capacidad, y el agua sube por dentro
 * hasta lo que tiene esta semana. El color dice cómo de lleno está. Al tocar uno, la cámara vuela hasta él.
 */
const BANDAS = [
  { hasta: 20, c: '#ff4d5e', n: 'menos del 20 %' },
  { hasta: 40, c: '#ffb02e', n: '20-40 %' },
  { hasta: 60, c: '#a9dcff', n: '40-60 %' },
  { hasta: 80, c: '#3fe6ff', n: '60-80 %' },
  { hasta: 101, c: '#5aa8ff', n: '80 % o más' },
]
const colorDe = (p: number) => (BANDAS.find(b => p < b.hasta) ?? BANDAS[4]).c
type Filtro = 'todos' | 'bajos' | 'altos' | 'grandes'
const FILTROS: { id: Filtro; n: string }[] = [
  { id: 'todos', n: 'Todos' }, { id: 'grandes', n: 'Los 50 mayores' }, { id: 'bajos', n: 'Por debajo del 30 %' }, { id: 'altos', n: 'Por encima del 80 %' },
]

export function Vista3D({ onCerrar, onPick }: { onCerrar: () => void; onPick: (s: Sel) => void }) {
  const rs = data.reservoirs
  const [filtro, setFiltro] = useState<Filtro>('todos'), [sel, setSel] = useState<string | null>(null)
  const max = useMemo(() => Math.max(...rs.map(r => r.c)), [rs])
  const grandes = useMemo(() => new Set([...rs].sort((a, b) => b.c - a.c).slice(0, 50).map(r => r.id)), [rs])
  const lista = rs.filter(r => filtro === 'todos' ? true : filtro === 'grandes' ? grandes.has(r.id) : filtro === 'bajos' ? pct(r) < 30 : pct(r) >= 80)
  const puntos: Punto3D[] = lista.map(r => ({ id: String(r.id), n: r.n, lon: r.x, lat: r.y, h: Math.sqrt(r.c / max), lleno: r.c ? r.a / r.c : 0, color: colorDe(pct(r)) }))
  const byId = new Map(rs.map(r => [String(r.id), r]))
  const orden = [...rs].sort((a, b) => b.c - a.c), puesto = new Map(orden.map((r, i) => [r.id, i + 1]))
  const a = lista.reduce((s, r) => s + r.a, 0), c = lista.reduce((s, r) => s + r.c, 0)
  return (
    <motion.div className="v3d" role="dialog" aria-modal="true" aria-label="Embalses en 3D" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <header className="v3d-cab">
        <div>
          <h2>Embalses en holograma</h2>
          <p>{fmt(lista.length)} embalses · {fmt(a)} de {fmt(c)} hm³ ({fmtPct((a / c) * 100)}). La columna es la capacidad; la luz de dentro, el agua de esta semana.</p>
        </div>
        <button className="icon-btn" onClick={onCerrar} aria-label="Cerrar la vista 3D"><X size={18} /></button>
      </header>
      <div className="v3d-filtros" role="group" aria-label="Qué embalses">
        {FILTROS.map(f => <button key={f.id} className={filtro === f.id ? 'is-on' : ''} aria-pressed={filtro === f.id} onClick={() => { setFiltro(f.id); setSel(null) }}>{f.n}</button>)}
      </div>
      <div className="v3d-mapa">
        <Mapa3D
          puntos={puntos} etiqueta="Embalses de España en 3D: altura según capacidad, relleno según el agua embalsada" alto={0} acento="#3fe6ff" altura={1.15}
          sel={sel} onSel={setSel}
          leyenda={BANDAS.map(b => <span key={b.c}><i style={{ background: b.c }} />{b.n}</span>)}
          ficha={p => {
            const r = byId.get(p.id)
            if (!r) return null
            return (
              <>
                <b>{r.n}</b>
                <span className="m3d-sub">{r.riv ? `Río ${r.riv} · ` : ''}{data.basins[r.b]}</span>
                <span className="m3d-dato" style={{ color: p.color }}>{fmtPct(pct(r))}</span>
                <span>{fmt(r.a)} de {fmt(r.c)} hm³ · {r.d === 0 ? 'igual que la semana pasada' : `${r.d > 0 ? '+' : '−'}${fmt(Math.abs(r.d), Math.abs(r.d) < 1 ? 1 : 0)} hm³ en una semana`}</span>
                <span>El {fmt(puesto.get(r.id) ?? 0)}.º por capacidad de {fmt(rs.length)}.</span>
                <button className="v3d-ir" onClick={() => { onPick({ k: 'res', id: r.id }); onCerrar() }}>Ver su ficha en el mapa</button>
              </>
            )
          }}
        />
      </div>
    </motion.div>
  )
}
