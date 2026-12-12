import { useEffect, useMemo, useState } from 'react'
import { Pause, Play, Sunrise, Sunset } from 'lucide-react'
import { nf } from '../graficos'
import { CAPITALES } from '../../scripts/capitales.mjs'

/**
 * Las horas de sol de cada capital, calculadas (algoritmo de la NOAA) con sus coordenadas: no es un dato descargado,
 * es astronomía. Cada fila va de la salida a la puesta del sol en hora oficial; el deslizador recorre el año.
 */
const RAD = Math.PI / 180
type Cap = { cod: string; n: string; lat: number; lon: number; tz: string }
const CAPS: Cap[] = Object.entries(CAPITALES as Record<string, [string, number, number]>)
  .map(([cod, [n, lat, lon]]) => ({ cod, n, lat, lon, tz: cod === '35' || cod === '38' ? 'Atlantic/Canary' : 'Europe/Madrid' }))

/** Minutos UTC de salida, mediodía y puesta del sol para el día (UTC) dado. */
function sol(dia: Date, lat: number, lon: number) {
  const ini = Date.UTC(dia.getUTCFullYear(), 0, 1), N = Math.floor((dia.getTime() - ini) / 864e5) + 1
  const g = 2 * Math.PI / 365 * (N - 1)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const de = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const c = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(de)) - Math.tan(lat * RAD) * Math.tan(de)
  const ha = Math.acos(Math.max(-1, Math.min(1, c))) / RAD
  return { sale: 720 - 4 * (lon + ha) - eq, mediodia: 720 - 4 * lon - eq, pone: 720 - 4 * (lon - ha) - eq }
}
/** Diferencia en minutos entre la hora oficial de `tz` y UTC en ese instante (cambia con el horario de verano). */
const fmtCache = new Map<string, Intl.DateTimeFormat>()
function desfase(t: number, tz: string) {
  let f = fmtCache.get(tz)
  if (!f) { f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', day: '2-digit' }); fmtCache.set(tz, f) }
  const p = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, x.value]))
  const d = new Date(t)
  let m = +p.hour * 60 + +p.minute - (d.getUTCHours() * 60 + d.getUTCMinutes())
  if (+p.day !== d.getUTCDate()) m += m < 0 ? 1440 : -1440
  return m
}
const hhmm = (m: number) => { const x = Math.round(((m % 1440) + 1440) % 1440); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}` }
const dur = (m: number) => `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')} min`
const fechaCorta = (t: number) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' })

/** Un día del año en hora oficial para todas las capitales, ordenadas de oeste a este (Canarias al final). */
function una(t: number, c: Cap) {
  const s = sol(new Date(t), c.lat, c.lon), o = desfase(t + 12 * 36e5, c.tz)
  return { ...c, sale: s.sale + o, pone: s.pone + o, mediodia: s.mediodia + o, luz: s.pone - s.sale }
}
function calcula(t: number) {
  return CAPS.map(c => una(t, c)).sort((a, b) => (a.tz === b.tz ? a.lon - b.lon : a.tz === 'Atlantic/Canary' ? 1 : -1))
}

export function Sol() {
  // El día de hoy en la península, aunque el navegador tenga otra zona horaria
  const hoy = useMemo(() => { const [a, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()).split('-').map(Number); return Date.UTC(a, m - 1, d) }, [])
  const año = new Date(hoy).getUTCFullYear(), ini = Date.UTC(año, 0, 1), dias = (Date.UTC(año + 1, 0, 1) - ini) / 864e5
  const [n, setN] = useState(Math.round((hoy - ini) / 864e5)), [play, setPlay] = useState(false), [sel, setSel] = useState<string | null>(null)
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (!play) return
    const id = setInterval(() => setN(x => (x + (reduce ? 15 : 2)) % dias), reduce ? 400 : 45)
    return () => clearInterval(id)
  }, [play, dias, reduce])
  const t = ini + n * 864e5, esHoy = t === hoy
  const filas = useMemo(() => calcula(t), [t])
  const pen = filas.filter(f => f.tz === 'Europe/Madrid')
  const tarde = pen.reduce((a, b) => (b.sale > a.sale ? b : a)), pronto = pen.reduce((a, b) => (b.sale < a.sale ? b : a))
  const ocasoPronto = pen.reduce((a, b) => (b.pone < a.pone ? b : a)), ocasoTarde = pen.reduce((a, b) => (b.pone > a.pone ? b : a))
  const larga = filas.reduce((a, b) => (b.luz > a.luz ? b : a)), corta = filas.reduce((a, b) => (b.luz < a.luz ? b : a))
  // Madrid a lo largo del año: el día más corto, la puesta más temprana y la salida más tardía no caen el mismo día
  const madrid = useMemo(() => { const m = CAPS.find(c => c.cod === '28')!; return Array.from({ length: dias }, (_, k) => ({ k, ...una(ini + k * 864e5, m) })) }, [ini, dias])
  const ext = (cmp: (a: typeof madrid[0], b: typeof madrid[0]) => boolean) => madrid.reduce((a, b) => (cmp(b, a) ? b : a))
  const mCorto = ext((a, b) => a.luz < b.luz), mLargo = ext((a, b) => a.luz > b.luz)
  const mOcaso = ext((a, b) => a.k < 200 ? false : a.pone < b.pone) // la puesta más temprana del final del año
  const mSale = ext((a, b) => a.k > 60 ? false : a.sale > b.sale) // la salida más tardía de enero
  const mHoy = madrid[n], mAyer = madrid[(n - 1 + dias) % dias]
  const cambio = mHoy.luz - mAyer.luz
  const H0 = 4 * 60, H1 = 23 * 60, x = (m: number) => ((m - H0) / (H1 - H0)) * 100
  const ahora = (() => { const t = Date.now(), d = new Date(t); return d.getUTCHours() * 60 + d.getUTCMinutes() + desfase(t, 'Europe/Madrid') })()
  const s = filas.find(f => f.cod === sel)
  return (
    <div className="graficos">
      <section className="gcard is-wide sol">
        <h2>La luz del día en cada capital</h2>
        <p className="lead">
          {esHoy ? 'Hoy' : `El ${fechaCorta(t)}`} el sol sale antes en <b>{pronto.n}</b> ({hhmm(pronto.sale)}) y más tarde en <b>{tarde.n}</b> ({hhmm(tarde.sale)}): {Math.round(tarde.sale - pronto.sale)} minutos de diferencia con el mismo reloj.
          {' '}Se pone antes en {ocasoPronto.n} ({hhmm(ocasoPronto.pone)}) y más tarde en {ocasoTarde.n} ({hhmm(ocasoTarde.pone)}).
          {' '}El día más largo es el de {larga.n} ({dur(larga.luz)}) y el más corto, el de {corta.n} ({dur(corta.luz)}).
        </p>
        <div className="reproducir sol-mando">
          <button onClick={() => setPlay(p => !p)} aria-label={play ? 'Pausar' : 'Recorrer el año'}>{play ? <Pause size={18} /> : <Play size={18} />}</button>
          <input type="range" min={0} max={dias - 1} value={n} onChange={e => { setPlay(false); setN(+e.target.value) }} aria-label="Día del año" />
          <output>{fechaCorta(t)}</output>
          {!esHoy && <button className="sol-hoy" onClick={() => { setPlay(false); setN(Math.round((hoy - ini) / 864e5)) }}>Hoy</button>}
        </div>
        <div className="sol-tabla" role="list" aria-label="Salida y puesta del sol por capital, de oeste a este">
          <div className="sol-fila sol-eje" aria-hidden><span />
            <span className="sol-pista">{[6, 9, 12, 15, 18, 21].map(h => <em key={h} style={{ left: `${x(h * 60)}%` }}>{h}:00</em>)}{esHoy && <i className="sol-ahora" style={{ left: `${x(ahora)}%` }} />}</span>
          </div>
          {filas.map((f, i) => {
            const canaria = f.tz === 'Atlantic/Canary', sepa = canaria && filas[i - 1]?.tz !== f.tz
            return <div key={f.cod} role="listitem" className={`sol-fila ${sel === f.cod ? 'is-on' : ''} ${sepa ? 'is-sepa' : ''}`}>
              <button className="sol-n" onClick={() => setSel(sel === f.cod ? null : f.cod)} aria-pressed={sel === f.cod}>{f.n}</button>
              <span className="sol-pista" onClick={() => setSel(sel === f.cod ? null : f.cod)}>
                <i className="sol-luz" style={{ left: `${x(f.sale)}%`, width: `${x(f.pone) - x(f.sale)}%` }} aria-label={`${f.n}: sale a las ${hhmm(f.sale)} y se pone a las ${hhmm(f.pone)}`} />
                <i className="sol-cenit" style={{ left: `${x(f.mediodia)}%` }} />
                {esHoy && <i className="sol-ahora" style={{ left: `${x(ahora)}%` }} />}
              </span>
            </div>
          })}
        </div>
        {s && <p className="sol-ficha" role="status"><b>{s.n}</b> <Sunrise size={15} /> {hhmm(s.sale)} <Sunset size={15} /> {hhmm(s.pone)} · {dur(s.luz)} de sol · mediodía solar a las {hhmm(s.mediodia)}{s.tz === 'Atlantic/Canary' ? ' (hora canaria)' : ''}</p>}
        <p className="nota">Cada fila, de la salida a la puesta del sol en hora oficial; la raya fina es el mediodía solar, cuando el sol está más alto{esHoy ? ', y la rosa, la hora de ahora' : ''}. Las capitales van de oeste a este; Canarias, con su hora. Es un cálculo astronómico con las coordenadas de cada capital (algoritmo de la NOAA), no una medición: puede variar un par de minutos y no tiene en cuenta las montañas.</p>
      </section>
      <section className="gcard is-wide sol-madrid">
        <div>
        <h2>Madrid, a lo largo de {año}</h2>
        <p className="lead">
          {esHoy ? 'Hoy' : `El ${fechaCorta(t)}`} Madrid tiene <b>{dur(mHoy.luz)}</b> de sol, {Math.abs(cambio) < 0.5 ? 'casi lo mismo que el día anterior' : <>{nf(Math.abs(cambio), 1)} minutos {cambio > 0 ? 'más' : 'menos'} que el día anterior</>}.
          {' '}El día más corto es hacia el {fechaCorta(ini + mCorto.k * 864e5)} ({dur(mCorto.luz)}) y el más largo, hacia el {fechaCorta(ini + mLargo.k * 864e5)} ({dur(mLargo.luz)}).
        </p>
        <p className="lead">Una rareza: la puesta de sol más temprana no cae el día más corto, sino antes, el <b>{fechaCorta(ini + mOcaso.k * 864e5)}</b> ({hhmm(mOcaso.pone)}), y la salida más tardía llega después, el <b>{fechaCorta(ini + mSale.k * 864e5)}</b> ({hhmm(mSale.sale)}). Es por la forma de la órbita de la Tierra: el mediodía solar se va retrasando unos minutos en estas semanas.</p>
        {(() => { const inv = madrid[mCorto.k].mediodia, ver = madrid[mLargo.k].mediodia; return <p className="lead">El sol está más alto en Madrid hacia las <b>{hhmm(inv)}</b> en invierno y las <b>{hhmm(ver)}</b> en verano, no a las 12:00: el reloj de la península va {dur(inv - 720).replace(' 0', ' ')} por delante del sol en invierno y {dur(ver - 720).replace(' 0', ' ')} en verano.</p> })()}
        </div>
        <Año madrid={madrid} n={n} onN={k => { setPlay(false); setN(k) }} año={año} />
      </section>
    </div>
  )
}

/** El año de Madrid: la franja de luz entre la salida y la puesta, día a día; la raya marca el día elegido. */
function Año({ madrid, n, onN, año }: { madrid: { k: number; sale: number; pone: number }[]; n: number; onN: (k: number) => void; año: number }) {
  const W = 520, H = 260, L = 34, B = 22, D = madrid.length
  const y0 = 4 * 60, y1 = 23 * 60
  const X = (k: number) => L + (k / (D - 1)) * (W - L - 6), Y = (m: number) => 6 + ((m - y0) / (y1 - y0)) * (H - B - 6)
  const zona = `M${madrid.map(d => `${X(d.k).toFixed(1)},${Y(d.sale).toFixed(1)}`).join('L')}L${[...madrid].reverse().map(d => `${X(d.k).toFixed(1)},${Y(d.pone).toFixed(1)}`).join('L')}Z`
  const meses = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m, i) => ({ m, k: (Date.UTC(año, i, 1) - Date.UTC(año, 0, 1)) / 864e5 }))
  const d = madrid[n]
  const elige = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); const k = Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - 6) * (D - 1)); onN(Math.max(0, Math.min(D - 1, k))) }
  return (
    <svg className="sol-año" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Horas de sol en Madrid a lo largo de ${año}: la franja va de la salida a la puesta del sol`} onPointerDown={elige} onPointerMove={e => e.buttons && elige(e)}>
      <defs><linearGradient id="sol-g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ff8a5c" /><stop offset=".45" stopColor="#ffd36a" /><stop offset="1" stopColor="#ff7a6b" /></linearGradient></defs>
      {[6, 9, 12, 15, 18, 21].map(h => <g key={h}><line x1={L} x2={W - 6} y1={Y(h * 60)} y2={Y(h * 60)} className="sol-reja" /><text x={L - 5} y={Y(h * 60) + 4} textAnchor="end">{h}:00</text></g>)}
      <path d={zona} fill="url(#sol-g)" opacity=".85" />
      {meses.map(m => <text key={m.k} x={X(m.k) + 4} y={H - 6}>{m.m}</text>)}
      <line x1={X(n)} x2={X(n)} y1={Y(d.sale) - 8} y2={Y(d.pone) + 8} className="sol-dia" />
      <circle cx={X(n)} cy={Y(d.sale)} r={3.5} className="sol-punto" /><circle cx={X(n)} cy={Y(d.pone)} r={3.5} className="sol-punto" />
    </svg>
  )
}
