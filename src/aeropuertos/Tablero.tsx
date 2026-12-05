import { useEffect, useState } from 'react'
import { nf } from '../graficos'

/**
 * El tablero de salidas: un panel de paletas como el de los aeropuertos. Cada fila es una ruta; las letras
 * «caen» una a una al cambiar de aeropuerto (animación CSS por letra). Tocar una fila la destaca.
 */
export function Tablero({ filas, clave }: { filas: { id: string; destino: string; via: string; v: number }[]; clave: string }) {
  const [sel, setSel] = useState<string | null>(null)
  useEffect(() => setSel(null), [clave])
  const letras = (t: string, n: number, d0: number) => t.toUpperCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').padEnd(n, ' ').slice(0, n).split('').map((c, i) => <span key={clave + i} className="tb-l" style={{ animationDelay: `${d0 + i * 18}ms` }}>{c === ' ' ? ' ' : c}</span>)
  return (
    <div className="tablero" role="table" aria-label="Rutas con más pasajeros">
      <div className="tb-cab" role="row"><span role="columnheader">Destino</span><span role="columnheader">Desde</span><span role="columnheader">Pasajeros al año</span></div>
      {filas.map((f, k) => (
        <button key={clave + f.id} role="row" className={`tb-fila ${sel === f.id ? 'is-on' : ''}`} onClick={() => setSel(sel === f.id ? null : f.id)}>
          <span className="tb-dest" role="cell">{letras(f.destino, 18, k * 60)}</span>
          <span className="tb-via" role="cell">{letras(f.via, 11, k * 60 + 120)}</span>
          <span className="tb-v" role="cell">{letras(`${nf(f.v / 1e6, 2)} M`, 6, k * 60 + 200)}</span>
        </button>
      ))}
    </div>
  )
}
