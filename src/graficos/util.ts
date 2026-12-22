import { useEffect, useRef, useState } from 'react'

/** Ancho real del contenedor, para dibujar en píxeles y que el texto no se deforme. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el); setW(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

/** Se pone a true la primera vez que el gráfico entra en pantalla: ahí empieza su animación. */
export function useInView<T extends Element>(margin = '0px 0px -12% 0px') {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el || seen) return
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect() } }, { rootMargin: margin })
    io.observe(el); return () => io.disconnect()
  }, [seen, margin])
  return [ref, seen] as const
}

export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Marcas redondas del eje: 0 / 200 / 400… */
export function niceTicks(lo: number, hi: number, n = 4) {
  if (hi === lo) { hi = lo + 1 }
  const raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p
  const step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step
  const out: number[] = []
  for (let v = a; v <= b + step / 2; v += step) out.push(+v.toFixed(10))
  return out
}

export const nf = (v: number, d = 0) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' } as Intl.NumberFormatOptions)
/** 1.284 / 12,9 mil / 4,2 M */
export function compact(v: number) {
  const a = Math.abs(v)
  if (a >= 1e6) return nf(v / 1e6, a >= 1e7 ? 0 : 1) + ' M'
  if (a >= 1e4) return nf(v / 1e3, 0) + ' mil'
  return nf(v, a < 10 && a % 1 ? 1 : 0)
}

/** Sitio que piden las cifras del eje vertical (11 px): así no se cortan las largas ni sobra hueco con las cortas. */
export const margenEje = (ticks: number[], f: (v: number) => string, min = 24) => Math.max(min, Math.ceil(Math.max(...ticks.map(t => f(t).length)) * 5.9) + 9)
/** Pantalla de móvil: rankings más cortos y etiquetas dentro del gráfico. */
export const esMovil = () => typeof innerWidth !== 'undefined' && innerWidth < 700

/** Marcas del eje horizontal. Si los valores son instantes y caben en pocos días, caen en horas en punto (0, 6, 12…) y no en cifras redondas de milisegundos. */
export function marcasX(x0: number, x1: number, W: number) {
  const span = x1 - x0, H = 36e5
  if (x0 > 1e11 && span > 0 && span <= 96 * H) {
    const paso = H * ([1, 2, 3, 6, 12, 24].find(p => span / (p * H) <= Math.max(2, W / 58)) ?? 24)
    if (span >= paso) { const out: number[] = []; for (let v = Math.ceil(x0 / paso) * paso; v <= x1; v += paso) out.push(v); return out }
  }
  return niceTicks(x0, x1, Math.max(2, Math.floor(W / 85))).filter(v => v >= x0 && v <= x1)
}
