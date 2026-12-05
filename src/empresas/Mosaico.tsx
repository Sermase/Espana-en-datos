import { useEffect, useMemo, useState } from 'react'
import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy'
import { ArrowLeft, Pause, Play } from 'lucide-react'
import { nf } from '../graficos'
import { useWidth } from '../graficos/util'

export type Hoja = { id: string; n: string; v: (number | null)[] }
export type Grupo = { id: string; n: string; v: (number | null)[]; hojas: Hoja[] }
export const COLORES = ['#9fd36b', '#3987e5', '#c98500', '#d95926', '#9085e9', '#199e70', '#e66767', '#d55181', '#4fb6c4', '#b0a46f']
const mill = (v: number) => v >= 1000 ? `${nf(v / 1000, v >= 1e5 ? 0 : 1)} mil M€` : `${nf(v)} M€`

/**
 * Mosaico de la economía: cada rectángulo es una actividad y su tamaño, lo que produce (valor añadido).
 * El deslizador mueve el año y los rectángulos se recolocan con una transición; tocar un sector entra en él
 * y enseña sus actividades en grande. Todo con divs y transiciones CSS.
 */
export function Mosaico({ años, grupos, total, que = 'de valor añadido', todo = 'Toda la economía', de = 'lo que produce España', colores = COLORES }: { años: string[]; grupos: Grupo[]; total: (number | null)[]; que?: string; todo?: string; de?: string; colores?: string[] }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const n = años.length
  const [i, setI] = useState(n - 1), [play, setPlay] = useState(false), [zoom, setZoom] = useState<string | null>(null), [ojo, setOjo] = useState<string | null>(null)
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => setI(x => { if (x >= n - 1) { setPlay(false); return n - 1 } return x + 1 }), 650)
    return () => clearInterval(t)
  }, [play, n])
  const w = Math.max(300, W || 800), h = Math.round(Math.min(560, Math.max(380, w * 0.55)))
  const cajas = useMemo(() => {
    const gs = zoom ? grupos.filter(g => g.id === zoom) : grupos
    const raiz = hierarchy<{ id: string; n?: string; g?: number; v?: number; children?: unknown[] }>({ id: 'r', children: gs.map(g => ({ id: g.id, n: g.n, g: grupos.indexOf(g), children: g.hojas.map(x => ({ id: x.id, n: x.n, g: grupos.indexOf(g), v: Math.max(0, x.v[i] ?? 0) })) })) })
      .sum(d => d.v ?? 0).sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    treemap<typeof raiz.data>().tile(treemapSquarify.ratio(1.3)).size([w, h]).paddingInner(2).paddingTop(zoom ? 0 : 2).round(true)(raiz)
    return raiz.leaves().map(l => { const b = l as unknown as { x0: number; x1: number; y0: number; y1: number }; return { id: l.data.id, n: l.data.n ?? '', g: l.data.g ?? 0, grupo: l.parent?.data.n ?? '', gid: l.parent?.data.id ?? '', v: l.value ?? 0, x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 } })
  }, [grupos, i, w, h, zoom])
  const tot = total[i] ?? cajas.reduce((a, c) => a + c.v, 0)
  const zg = zoom ? grupos.find(g => g.id === zoom) : null
  const sumZ = zg ? (zg.v[i] ?? 0) : tot
  const c = cajas.find(x => x.id === ojo)
  return (
    <div className="mosaico" ref={ref}>
      <div className="reproducir">
        <button onClick={() => { if (i >= n - 1) setI(0); setPlay(p => !p) }} aria-label={play ? 'Pausar' : 'Reproducir'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
        <input type="range" min={0} max={n - 1} value={i} onChange={e => { setPlay(false); setI(+e.target.value) }} aria-label="Año" />
        <output>{años[i]}</output>
      </div>
      <p className="lead" aria-live="polite">{zg ? <><button className="volver" onClick={() => setZoom(null)}><ArrowLeft size={15} /> {todo}</button> <b>{zg.n}</b>: {mill(sumZ)}, el {nf(sumZ / tot * 100, 1)} % de {de} en {años[i]}.</> : <>España produjo <b>{mill(tot)}</b> {que} en {años[i]}. Toca un grupo para entrar.</>}</p>
      <div className="mo-lienzo" style={{ height: h }} role="img" aria-label={`Valor añadido por actividad en ${años[i]}`} onPointerLeave={() => setOjo(null)}>
        {cajas.map(b => { const pct = b.v / tot * 100, grande = b.w > 70 && b.h > 34; return (
          <button key={b.id} className={`mo-caja ${ojo === b.id ? 'is-on' : ''}`} style={{ left: b.x, top: b.y, width: b.w, height: b.h, background: colores[b.g % colores.length] }}
            onPointerEnter={() => setOjo(b.id)} onFocus={() => setOjo(b.id)} onClick={() => (zoom ? setOjo(b.id) : setZoom(b.gid))} aria-label={`${b.n}: ${mill(b.v)}`}>
            {grande && <><span>{b.n}</span><b>{nf(pct, 1)} %</b></>}
          </button>
        ) })}
      </div>
      <div className="mo-pie">{c ? <><i style={{ background: colores[c.g % colores.length] }} /><b>{c.n}</b> · {c.grupo} · {mill(c.v)} ({nf(c.v / tot * 100, 1)} % del total)</> : 'Pasa el dedo por una caja para ver su cifra.'}</div>
      {!zoom && <div className="chips mo-ley">{grupos.map((g, k) => <button key={g.id} onClick={() => setZoom(g.id)} style={{ ['--c' as string]: colores[k % colores.length] }}><i />{g.n}</button>)}</div>}
    </div>
  )
}

/**
 * Quién tira del carro: cada año, una columna con lo que aporta cada sector al crecimiento
 * (arriba si suma, abajo si resta) y un punto blanco con el crecimiento total.
 */
export function Tiran({ años, sectores, total, sel, onSel }: { años: string[]; sectores: { id: string; n: string; v: (number | null)[] }[]; total: (number | null)[]; sel: string | null; onSel: (id: string | null) => void }) {
  const [ref, W] = useWidth<HTMLDivElement>()
  const [h, setH] = useState<number | null>(null)
  const w = Math.max(300, W || 800), H = 320, L = 34, R = 6, T = 10, B = 22
  const n = años.length, bw = (w - L - R) / n
  const pos = años.map((_, i) => sectores.reduce((a, s) => a + Math.max(0, s.v[i] ?? 0), 0)), neg = años.map((_, i) => sectores.reduce((a, s) => a + Math.min(0, s.v[i] ?? 0), 0))
  const hi = Math.ceil(Math.max(...pos, ...total.map(x => x ?? 0))), lo = Math.floor(Math.min(...neg, ...total.map(x => x ?? 0)))
  const y = (v: number) => T + (hi - v) / (hi - lo || 1) * (H - T - B)
  const paso = hi - lo > 12 ? 4 : 2, ticks: number[] = []; for (let t = Math.ceil(lo / paso) * paso; t <= hi; t += paso) ticks.push(t)
  const k = h ?? n - 1
  return (
    <div className="tiran" ref={ref}>
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label="Contribución de cada sector al crecimiento, por año" onPointerLeave={e => e.pointerType !== 'touch' && setH(null)}>
        {ticks.map(t => <g key={t}><line x1={L} x2={w - R} y1={y(t)} y2={y(t)} className={t === 0 ? 'ti-cero' : 'ti-grid'} /><text x={L - 5} y={y(t) + 4} className="ti-y">{t}</text></g>)}
        {años.map((a, i) => { let up = 0, dn = 0; return (
          <g key={a} onPointerEnter={() => setH(i)} onPointerDown={() => setH(i)}>
            <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
            {sectores.map((s, j) => { const v = s.v[i] ?? 0; if (!v) return null; const y0 = v > 0 ? up : dn; if (v > 0) up += v; else dn += v; const a0 = y(v > 0 ? y0 + v : y0), a1 = y(v > 0 ? y0 : y0 + v); return <rect key={s.id} x={L + i * bw + 1} width={Math.max(1, bw - 2)} y={a0} height={Math.max(0.5, a1 - a0)} fill={COLORES[j % COLORES.length]} opacity={sel && sel !== s.id ? 0.15 : h != null && h !== i ? 0.6 : 1} className="ti-barra" style={{ animationDelay: `${i * 25}ms` }} /> })}
            {total[i] != null && <circle cx={L + (i + .5) * bw} cy={y(total[i]!)} r={Math.min(4, bw / 3)} className="ti-total" />}
            {(i % (n > 20 ? 4 : 2) === 0 || i === n - 1) && <text x={L + (i + .5) * bw} y={H - 6} className="ti-x">{n > 20 ? `'${a.slice(2)}` : a}</text>}
          </g>
        ) })}
      </svg>
      <div className="ti-detalle">
        <b>{años[k]}</b>: el valor añadido {(total[k] ?? 0) >= 0 ? 'creció' : 'cayó'} un {nf(Math.abs(total[k] ?? 0), 1)} %.
        <ul>{sectores.map((s, j) => ({ s, j, v: s.v[k] ?? 0 })).sort((a, b) => b.v - a.v).map(({ s, j, v }) => <li key={s.id}><button className={sel === s.id ? 'is-on' : ''} onClick={() => onSel(sel === s.id ? null : s.id)}><i style={{ background: COLORES[j % COLORES.length] }} />{s.n}<b className={v >= 0 ? 'mas' : 'menos'}>{v >= 0 ? '+' : '−'}{nf(Math.abs(v), 2)}</b></button></li>)}</ul>
      </div>
    </div>
  )
}
