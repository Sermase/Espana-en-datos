import { useEffect, useMemo, useState } from 'react'
import { Barras, nf } from '../graficos'

/**
 * Fiestas laborales de cada comunidad (resolución anual de la Dirección General de Trabajo en el BOE): el calendario del año
 * con las fiestas, los fines de semana y los puentes posibles, y la comparación entre comunidades. Todo se calcula aquí.
 */
type Año = { id: string; url: string; regiones: string[]; dias: { f: string; n: string; m: number[] }[] }
type F = { fecha: string; años: Record<string, Año> }
const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const SEM = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const NAC = '#ffd166', AUT = '#ff9ecf'
const dow = (y: number, m: number, d: number) => (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7 // lunes = 0
const corto = (r: string) => (/Valencian/.test(r) ? 'C. Valenciana' : r.replace(/^(Comunidad Foral de |Comunidad de |Comunidad Autónoma de |Principado de |Región de |Ciudad de |Ciudad Autónoma de )/, '').replace(/ \(.*\)$/, '').trim() || r)

/** Para una comunidad: fiestas con su día de la semana y los puentes y fines de semana largos que salen. */
function analiza(a: Año, r: number, y: number) {
  // Marcas del BOE: * nacional no sustituible, ** nacional que la comunidad mantiene, *** propia de la comunidad
  const fiestas = a.dias.filter(d => d.m[r] > 0).map(d => { const [, mm, dd] = d.f.split('-').map(Number); return { ...d, mes: mm - 1, dia: dd, w: dow(y, mm - 1, dd), nacional: d.m[r] <= 2 } })
  const laborables = fiestas.filter(f => f.w < 5)
  const puentes = fiestas.filter(f => f.w === 1 || f.w === 3) // martes o jueves: un día suelto entre la fiesta y el fin de semana
  const largos = fiestas.filter(f => f.w === 0 || f.w === 4) // lunes o viernes: tres días seguidos
  return { fiestas, laborables, puentes, largos, finde: fiestas.filter(f => f.w >= 5) }
}

export function Fiestas({ acc }: { acc: string }) {
  const [f, setF] = useState<F | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/festivos.json').then(r => (r.ok ? r.json() : Promise.reject())).then(setF, () => setErr(true)) }, [])
  const años = f ? Object.keys(f.años).sort() : []
  const hoy = new Date(), porDefecto = String(hoy.getMonth() >= 9 && años.includes(String(hoy.getFullYear() + 1)) ? hoy.getFullYear() + 1 : hoy.getFullYear())
  const [y, setY] = useState<string | null>(null), [r, setR] = useState<number | null>(null), [sel, setSel] = useState<string | null>(null)
  const Y = y ?? (años.includes(porDefecto) ? porDefecto : años.at(-1) ?? null)
  const a = f && Y ? f.años[Y] : null
  const R = r ?? (a ? Math.max(0, a.regiones.findIndex(x => /Madrid/.test(x))) : 0)
  const res = useMemo(() => (a ? analiza(a, R, +Y!) : null), [a, R, Y])
  const todas = useMemo(() => (a ? a.regiones.map((n, i) => ({ i, n, ...analiza(a, i, +Y!) })) : []), [a, Y])
  if (err) return <p className="nota">El calendario de fiestas no está disponible ahora mismo.</p>
  if (!f || !a || !res) return <p className="nota">Cargando el calendario…</p>
  const nombre = a.regiones[R]
  // días de lunes a viernes del año menos las fiestas que caen en ellos (sin las dos locales)
  const diasLab = (() => { let n = 0; for (let t = Date.UTC(+Y!, 0, 1); t < Date.UTC(+Y! + 1, 0, 1); t += 864e5) if ((new Date(t).getUTCDay() + 6) % 7 < 5) n++; return n - res.laborables.length })()
  const nac = a.dias.filter(d => d.m.every(x => x > 0))
  const masL = [...todas].sort((p, q) => q.laborables.length - p.laborables.length), masP = [...todas].sort((p, q) => q.puentes.length + q.largos.length - (p.puentes.length + p.largos.length))
  const s = sel ? res.fiestas.find(x => x.f === sel) : null
  return (
    <div className="graficos">
      <section className="gcard is-wide fiestas">
        <h2>Las fiestas de {Y}, comunidad a comunidad</h2>
        <p className="lead">
          En {Y} hay <b>{nac.length} fiestas el mismo día en toda España</b>. Con las suyas, {corto(nombre)} tiene <b>{res.fiestas.length}</b>: {res.laborables.length} caen de lunes a viernes{res.finde.length ? <> y {res.finde.length} en {res.finde.every(x => x.w === 5) ? 'sábado' : 'fin de semana'}</> : null}.
          {' '}{res.largos.length ? <>Salen <b>{res.largos.length} fines de semana de tres días</b> (fiesta en lunes o viernes)</> : <>No sale ningún fin de semana de tres días</>}
          {res.puentes.length ? <> y <b>{res.puentes.length} puente{res.puentes.length > 1 ? 's' : ''} posible{res.puentes.length > 1 ? 's' : ''}</b> si se coge el día suelto (fiesta en martes o jueves).</> : <>, y ningún puente de martes o jueves.</>}
          {' '}Quedan <b>{diasLab} días laborables</b> de lunes a viernes, antes de restar las dos fiestas locales.
        </p>
        {años.length > 1 && <div className="chips">{años.map(x => <button key={x} className={x === Y ? 'is-on' : ''} aria-pressed={x === Y} onClick={() => { setY(x); setSel(null) }}>{x}</button>)}</div>}
        <div className="chips fi-regiones">{a.regiones.map((x, i) => <button key={x} className={i === R ? 'is-on' : ''} aria-pressed={i === R} onClick={() => { setR(i); setSel(null) }}>{corto(x)}</button>)}</div>
        <div className="fi-año" key={`${Y}-${R}`}>
          {MES.map((m, mi) => {
            const n = new Date(Date.UTC(+Y!, mi + 1, 0)).getUTCDate(), p = dow(+Y!, mi, 1)
            return <div key={m} className="fi-mes">
              <h3>{m}</h3>
              <div className="fi-rejilla" role="grid" aria-label={`${m} de ${Y}`}>
                {SEM.map(d => <span key={d} className="fi-cab" aria-hidden>{d}</span>)}
                {Array.from({ length: p }, (_, k) => <span key={'v' + k} />)}
                {Array.from({ length: n }, (_, k) => {
                  const dia = k + 1, w = (p + k) % 7, fe = res.fiestas.find(x => x.mes === mi && x.dia === dia)
                  // el día suelto de un puente: lunes antes de una fiesta en martes, viernes después de una en jueves
                  const t = Date.UTC(+Y!, mi, dia), suelto = res.puentes.some(x => { const tx = Date.UTC(+Y!, x.mes, x.dia); return (x.w === 1 && tx - 864e5 === t) || (x.w === 3 && tx + 864e5 === t) })
                  const cls = fe ? (fe.nacional ? 'is-nac' : 'is-aut') : suelto ? 'is-puente' : w >= 5 ? 'is-finde' : ''
                  return fe
                    ? <button key={dia} className={`fi-d ${cls} ${sel === fe.f ? 'is-sel' : ''}`} style={{ animationDelay: `${mi * 40}ms` }} onClick={() => setSel(sel === fe.f ? null : fe.f)} aria-label={`${dia} de ${m.toLowerCase()}: ${fe.n}`}>{dia}</button>
                    : <span key={dia} className={`fi-d ${cls}`}>{dia}</span>
                })}
              </div>
            </div>
          })}
        </div>
        {s && <p className="fi-ficha" role="status"><b>{s.dia} de {MES[s.mes].toLowerCase()}</b>, {['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][s.w]}: {s.n || 'fiesta'} · {(() => { const k = a.dias.find(d => d.f === s.f && d.n === s.n)!.m.filter(x => x > 0).length, t = a.regiones.length; return `${s.nacional ? 'fiesta nacional' : 'fiesta de la comunidad'}${k === t ? ', en toda España' : k === 1 ? `, solo en ${corto(nombre)}` : `, en ${k} de las ${t} comunidades y ciudades autónomas`}` })()}</p>}
        <div className="fi-ley" aria-hidden><span><i style={{ background: NAC }} />Fiesta nacional</span><span><i style={{ background: AUT }} />Fiesta de la comunidad</span><span><i className="fi-rayas" />Día suelto de un puente</span><span><i className="fi-gris" />Sábado y domingo</span></div>
        <p className="nota">Faltan las dos fiestas locales de cada municipio: van en los boletines de cada provincia. Cuando una fiesta nacional cae en domingo, la comunidad puede pasarla al lunes; aquí sale donde la pone la resolución. Toca una fiesta para ver cuál es.</p>
      </section>
      <section className="gcard">
        <h2>Fiestas de lunes a viernes</h2>
        <p className="lead">Las que de verdad quitan un día de trabajo en {Y}. Más: {corto(masL[0].n)} ({masL[0].laborables.length}); menos: {corto(masL.at(-1)!.n)} ({masL.at(-1)!.laborables.length}).</p>
        <Barras titulo={`Fiestas en día laborable, ${Y}`} fmt={v => nf(v)} limite={19} items={masL.map(x => ({ id: String(x.i), nombre: corto(x.n), valor: x.laborables.length, color: acc, destacado: x.i === R, onClick: () => setR(x.i) }))} />
      </section>
      <section className="gcard">
        <h2>Puentes y fines de semana largos</h2>
        <p className="lead">Fiestas en lunes o viernes (tres días seguidos) más las de martes o jueves (puente si se coge el día suelto). Encabeza {corto(masP[0].n)}, con {masP[0].largos.length + masP[0].puentes.length}.</p>
        <Barras titulo={`Fines de semana largos y puentes, ${Y}`} fmt={v => nf(v)} limite={19} items={masP.map(x => ({ id: String(x.i), nombre: corto(x.n), sub: `${x.largos.length} de tres días · ${x.puentes.length} puente${x.puentes.length === 1 ? '' : 's'}`, valor: x.largos.length + x.puentes.length, color: '#ffd166', destacado: x.i === R, onClick: () => setR(x.i) }))} />
        <p className="fuente">Fuente: <a href={a.url} target="_blank" rel="noopener noreferrer">BOE, relación de fiestas laborales para {Y}</a> (Dirección General de Trabajo).</p>
      </section>
    </div>
  )
}
