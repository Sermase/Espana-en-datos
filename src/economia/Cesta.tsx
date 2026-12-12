import { useEffect, useMemo, useState } from 'react'
import { LineChart, nf } from '../graficos'

/**
 * La cesta de la compra (IPCA de Eurostat por productos, índice 2015 = 100, empalmado por scripts/cesta.mjs):
 * un tique que se imprime con lo que hoy cuesta lo que antes costaba 100 €, y la serie del producto elegido.
 */
type Item = { id: string; n: string; serie: [string, number][] }
type C = { fecha: string; items: Item[] }
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const mesL = (m: string) => `${MES[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`
const t = (m: string) => Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)
const eur = (v: number) => `${nf(v, 2)} €`
const DESDE = [{ k: '2019', n: 'Antes de la pandemia (2019)' }, { k: '2021', n: 'Antes de la subida (2021)' }, { k: 'año', n: 'Hace un año' }] as const
type Desde = (typeof DESDE)[number]['k']

/** Valor de referencia: la media del año elegido, o el mismo mes de un año antes. */
function base(s: [string, number][], d: Desde) {
  if (d === 'año') { const u = s.at(-1)!, m = `${+u[0].slice(0, 4) - 1}${u[0].slice(4)}`; return s.find(p => p[0] === m)?.[1] ?? null }
  const xs = s.filter(p => p[0].startsWith(d)).map(p => p[1])
  return xs.length >= 10 ? xs.reduce((a, b) => a + b, 0) / xs.length : null
}

export function Cesta() {
  const [c, setC] = useState<C | null>(null)
  useEffect(() => { fetch('./data/cesta.json').then(r => (r.ok ? r.json() : null)).then(setC, () => {}) }, [])
  const [d, setD] = useState<Desde>('2021'), [sel, setSel] = useState<string>('aceite')
  // por si acaso: fuera los productos con meses de retraso (el script ya los quita)
  const mi = (m: string) => +m.slice(0, 4) * 12 + +m.slice(5, 7)
  const ultM = c ? Math.max(...c.items.map(i => mi(i.serie.at(-1)![0]))) : 0
  const filas = useMemo(() => (c ? c.items.filter(i => i.id !== 'total' && mi(i.serie.at(-1)![0]) >= ultM - 3).map(i => { const b = base(i.serie, d), u = i.serie.at(-1)!; return b ? { ...i, hoy: (u[1] / b) * 100, mes: u[0] } : null }).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => b.hoy - a.hoy) : []), [c, d, ultM])
  if (!c || !filas.length) return null
  const tot = c.items.find(i => i.id === 'total'), bt = tot ? base(tot.serie, d) : null, hoyT = tot && bt ? (tot.serie.at(-1)![1] / bt) * 100 : null
  const it = c.items.find(i => i.id === sel) ?? c.items.find(i => i.id !== 'total')!
  const desdeTxt = d === 'año' ? 'hace un año' : `en ${d}`
  const arriba = filas[0], abajo = filas.at(-1)!
  // el pico del producto elegido y cuánto ha bajado desde entonces
  const pico = it.serie.reduce((a, b) => (b[1] > a[1] ? b : a)), ult = it.serie.at(-1)!
  const baja = pico[0] !== ult[0] && ult[1] < pico[1] * 0.97
  const desdeT = d === 'año' ? t(it.serie.at(-13)?.[0] ?? it.serie[0][0]) : Date.UTC(+d - 1, 0, 1)
  const ver = (s: [string, number][]) => s.filter(p => t(p[0]) >= desdeT).map(p => [t(p[0]), p[1]] as [number, number])
  return (
    <section className="gcard is-wide cesta">
      <h2>El tique de la compra</h2>
      <p className="lead">
        Lo que {desdeTxt} costaba 100 € cuesta hoy, de media, <b>{hoyT != null ? eur(hoyT) : '—'}</b>. Pero cada producto va a su aire: <b>{arriba.n.toLowerCase()}</b> cuesta {eur(arriba.hoy)} y {abajo.n.toLowerCase()}, {eur(abajo.hoy)}.
      </p>
      <div className="chips">{DESDE.map(x => <button key={x.k} className={x.k === d ? 'is-on' : ''} aria-pressed={x.k === d} onClick={() => setD(x.k)}>{x.n}</button>)}</div>
      <div className="cesta-grid">
        <div className="tique" key={d} role="list" aria-label={`Lo que costaba 100 € ${desdeTxt}, hoy`}>
          <div className="tique-cab"><b>SUPER DATOS</b><span>Lo que costaba 100 € {desdeTxt}</span></div>
          {filas.map((f, i) => (
            <button key={f.id} role="listitem" className={`tique-fila ${f.id === it.id ? 'is-on' : ''}`} style={{ animationDelay: `${i * 45}ms` }} onClick={() => { setSel(f.id); if (innerWidth < 800) requestAnimationFrame(() => document.querySelector('.cesta-serie')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })) }} aria-pressed={f.id === it.id}>
              <span className="tique-n">{f.n}</span>
              <i className="tique-barra" style={{ width: `${Math.min(100, Math.max(2, (f.hoy - 60) / 1.6))}%`, background: f.hoy >= 100 ? '#d95926' : '#3987e5' }} />
              <b>{eur(f.hoy)}</b>
            </button>
          ))}
          <div className="tique-pie"><span>Media de todo</span><b>{hoyT != null ? eur(hoyT) : '—'}</b></div>
        </div>
        <div className="cesta-serie">
          <h3>{it.n}</h3>
          <p className="lead">
            {baja ? <>Su precio tocó techo en {mesL(pico[0])} y desde entonces ha bajado un <b>{nf((1 - ult[1] / pico[1]) * 100, 0)} %</b>.</> : <>Su precio está {pico[0] === ult[0] ? <b>en máximos</b> : 'cerca de su máximo'} ({mesL(ult[0])}).</>}
            {' '}Desde 2015 ha {ult[1] >= 100 ? <>subido un <b>{nf(ult[1] - 100, 0)} %</b></> : <>bajado un <b>{nf(100 - ult[1], 0)} %</b></>}{tot ? <>; el IPCA general, un {nf(tot.serie.at(-1)![1] - 100, 0)} %</> : null}.
          </p>
          <LineChart titulo={`Precio de ${it.n.toLowerCase()} frente al general, índice 2015 = 100`} unidad="Índice, 2015 = 100" alto={220} fy={v => nf(v, 0)} fx={v => new Date(v).toLocaleDateString('es-ES', { month: 'short', year: 'numeric', timeZone: 'UTC' })}
            series={[{ id: it.id, nombre: it.n, color: '#ffb347', datos: ver(it.serie) }, ...(tot ? [{ id: 'total', nombre: 'IPCA general', color: '#9fb6bf', datos: ver(tot.serie), fondo: true }] : [])]} />
        </div>
      </div>
      <p className="nota">Índices de precios de consumo armonizados de Eurostat para España (con datos del INE): miden cómo cambia el precio de lo mismo, no lo que gastamos. Último mes: {mesL(filas[0].mes)}. Toca un producto para ver su historia.</p>
    </section>
  )
}
