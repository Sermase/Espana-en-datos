import { useState } from 'react'
import { nf } from '../graficos'
import { colorEscala } from '../geo/MapaProvincias'
import { useInView } from '../graficos/util'

export const ESCALA_RAYAS = ['#08519c', '#3f8fc5', '#c6dbef', '#fcbba1', '#ef3b2c', '#a50f15']
export const colorAnom = (v: number, amp = 2) => colorEscala(ESCALA_RAYAS, 0.5 + Math.max(-1, Math.min(1, v / amp)) / 2)

/**
 * Las rayas del calentamiento: un año por raya, de azul (más frío que la media de 1961-1990) a rojo (más cálido).
 * Las rayas se pintan de izquierda a derecha al entrar en pantalla; tocar una enseña su año y su diferencia.
 */
export function Rayas({ años, v, alto = 120, amp = 2, compacta = false, titulo }: { años: number[]; v: (number | null)[]; alto?: number; amp?: number; compacta?: boolean; titulo: string }) {
  const [ref, visto] = useInView<HTMLDivElement>()
  const [sel, setSel] = useState<number | null>(null)
  const n = años.length
  return (
    <div ref={ref} className={`rayas ${visto ? 'is-in' : ''} ${compacta ? 'is-compacta' : ''}`}>
      <div className="ra-tira" style={{ height: alto }} role="img" aria-label={titulo} onPointerLeave={() => setSel(null)}>
        {v.map((x, i) => <span key={años[i]} style={{ background: x == null ? 'transparent' : colorAnom(x, amp), transitionDelay: `${i * 12}ms` }}
          className={sel === i ? 'is-on' : ''} onPointerEnter={() => !compacta && setSel(i)} onClick={() => !compacta && setSel(sel === i ? null : i)} />)}
      </div>
      {!compacta && <div className="ra-pie">
        <span>{años[0]}</span>
        <b aria-live="polite">{sel != null ? (v[sel] == null ? `${años[sel]}: sin dato` : `${años[sel]}: ${v[sel]! >= 0 ? '+' : '−'}${nf(Math.abs(v[sel]!), 2)} °C frente a 1961-1990`) : 'Toca una raya'}</b>
        <span>{años[n - 1]}</span>
      </div>}
    </div>
  )
}
