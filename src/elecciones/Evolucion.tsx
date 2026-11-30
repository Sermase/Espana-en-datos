import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { ColApiladas, LineChart, nf, useInView } from '../graficos'
import { Card, añoDe, pct, type Eleccion } from './App'
import { repartir, vivo } from './reparto'

const eje = (es: Eleccion[]) => ({ fx: (v: number) => añoDe(es[v]?.clave ?? ''), fxEje: (v: number) => (es[v]?.clave ?? '').slice(0, 4), ticksX: es.map((_, i) => i).filter(i => (es.length - 1 - i) % 4 === 0) })

/**
 * Río de escaños: una franja de 350 escaños por elección, partido a partido y del mayor al menor.
 * Las franjas crecen una tras otra al aparecer. Tocar un partido lo sigue por todas las elecciones.
 */
function Rio({ es, sel, setSel, ver }: { es: Eleccion[]; sel: string | null; setSel: (id: string | null) => void; ver: (c: string) => void }) {
  const [ref, visto] = useInView<HTMLDivElement>()
  const [ojo, setOjo] = useState<{ k: string; id: string } | null>(null)
  return (
    <div className="rio" ref={ref} role="table" aria-label="Escaños de cada partido en cada elección">
      {es.map((e, r) => {
        const ps = e.partidos.filter(p => p.escanos > 0)
        const s = sel ? ps.find(p => p.id === sel) : null
        let x = 0
        return (
          <div className="rio-f" key={e.clave} role="row">
            <button className="rio-a" role="rowheader" onClick={() => ver(e.clave)} title="Ver esta elección">{añoDe(e.clave)}</button>
            <div className="rio-b" role="cell" aria-label={ps.map(p => `${p.id} ${p.escanos}`).join(', ')}>
              {ps.map(p => { const w = p.escanos / 350 * 100, l = x; x += w; const apagado = sel && sel !== p.id; return (
                <motion.span key={p.id} className="rio-s" style={{ left: `${l}%`, width: `${w}%`, background: vivo(p.color), opacity: apagado ? 0.16 : 1, transformOrigin: 'left' }}
                  initial={{ scaleX: 0 }} animate={{ scaleX: visto ? 1 : 0 }} transition={{ duration: 0.5, delay: r * 0.05 + l / 400 }}
                  onMouseEnter={() => setOjo({ k: e.clave, id: p.id })} onMouseLeave={() => setOjo(null)} onClick={() => setSel(sel === p.id ? null : p.id)}>
                  {w > 6 && <em>{p.id}</em>}
                </motion.span>
              ) })}
              <i className="rio-176" />
              {ojo?.k === e.clave && (() => { const p = ps.find(q => q.id === ojo.id)!; return <span className="rio-tip">{p.id}: <b>{p.escanos}</b> escaños · {pct(p.votos / e.validos * 100)} de los votos</span> })()}
            </div>
            <span className="rio-n" role="cell">{s ? s.escanos : sel ? '—' : ''}</span>
          </div>
        )
      })}
      <p className="nota">La raya blanca marca 176, la mayoría absoluta. Toca un año para ver esa elección entera.</p>
    </div>
  )
}

export function Evolucion({ es, ver }: { es: Eleccion[]; ver: (c: string) => void }) {
  const [sel, setSel] = useState<string | null>(null)
  const ej = eje(es)
  // Partidos con escaños en al menos dos elecciones o más de 20 en alguna, ordenados por su mejor resultado
  const ids = useMemo(() => {
    const m = new Map<string, { n: number; max: number; color: string | null }>()
    for (const e of es) for (const p of e.partidos) if (p.escanos > 0) { const x = m.get(p.id) ?? { n: 0, max: 0, color: p.color }; x.n++; x.max = Math.max(x.max, p.escanos); x.color = p.color ?? x.color; m.set(p.id, x) }
    return [...m.entries()].filter(([, x]) => x.n >= 2 || x.max >= 20).sort((a, b) => b[1].max - a[1].max).map(([id, x]) => ({ id, ...x }))
  }, [es])
  const [linea, setLinea] = useState<Set<string>>(() => new Set(ids.slice(0, 6).map(x => x.id)))
  const flip = (id: string) => { const s = new Set(linea); s.has(id) ? s.delete(id) : s.add(id); setLinea(s) }
  const v = (e: Eleccion, id: string) => { const p = e.partidos.find(q => q.id === id); return p ? p.votos / e.validos * 100 : null }
  // Medidas por elección
  const m = es.map(e => {
    const s = e.partidos.map(p => p.escanos / 350), vv = e.partidos.map(p => p.votos / e.validos)
    const gallagher = Math.sqrt(0.5 * (e.partidos.reduce((a, _p, i) => a + (vv[i] * 100 - s[i] * 100) ** 2, 0) + (e.otros / e.validos * 100) ** 2))
    const nep = 1 / s.reduce((a, x) => a + x * x, 0)
    const real = e.partidos.map(p => p.escanos), dh = repartir(e.partidos, 'dhondt', false, e.validos), pr = repartir(e.partidos, 'proporcional', false, e.validos)
    const mov = (a: number[], b: number[]) => a.reduce((t, x, i) => t + Math.abs(x - b[i]), 0) / 2
    const ord = [...e.partidos].sort((a, b) => b.votos - a.votos)
    return { gallagher, nep, prov: mov(dh, real), form: mov(pr, dh), dos: (ord[0].votos + ord[1].votos) / e.validos * 100 }
  })
  const k = es.length - 1
  const maxG = m.reduce((a, x, i) => (x.gallagher > m[a].gallagher ? i : a), 0), minG = m.reduce((a, x, i) => (x.gallagher < m[a].gallagher ? i : a), 0)
  const maxN = m.reduce((a, x, i) => (x.nep > m[a].nep ? i : a), 0)
  const comp = es.map((e, i) => ({ e, i })).filter(x => !x.e.soloResidentes && x.e.participacion != null)
  const pMax = comp.reduce((a, x) => (x.e.participacion! > a.e.participacion! ? x : a)), pMin = comp.reduce((a, x) => (x.e.participacion! < a.e.participacion! ? x : a))
  const ultRes = es[k].soloResidentes ? es[k] : null
  const mayorias = es.filter(e => e.partidos[0].escanos >= 176)
  return <div className="graficos">
    <Card t="Cincuenta años de Congreso" wide lead={<>Los escaños de cada partido en las {es.length} elecciones generales desde 1977. Ha habido mayoría absoluta {mayorias.length} veces: {mayorias.map(e => `${e.partidos[0].id} en ${añoDe(e.clave)}`).join(', ')}.{sel ? '' : ' Toca un partido para seguirlo.'}</>}>
      <Rio es={es} sel={sel} setSel={setSel} ver={ver} />
      <div className="chips seguir">{ids.slice(0, 18).map(x => <button key={x.id} className={sel === x.id ? 'is-on' : ''} aria-pressed={sel === x.id} onClick={() => setSel(sel === x.id ? null : x.id)} style={{ ['--c' as string]: vivo(x.color) }}><i />{x.id}</button>)}</div>
    </Card>
    <Card t="Votos de cada partido" wide lead="Porcentaje de los votos válidos en cada elección. Elige qué partidos ver; cada sigla va por separado aunque un partido herede de otro.">
      <div className="chips">{ids.slice(0, 18).map(x => <button key={x.id} className={linea.has(x.id) ? 'is-on' : ''} aria-pressed={linea.has(x.id)} onClick={() => flip(x.id)} style={{ ['--c' as string]: vivo(x.color) }}><i />{x.id}</button>)}</div>
      <LineChart titulo="Porcentaje de voto por partido" alto={280} fy={y => pct(y, 0)} {...ej} yMin={0} series={ids.filter(x => linea.has(x.id)).map(x => ({ id: x.id, nombre: x.id, color: vivo(x.color), datos: es.map((e, i) => [i, v(e, x.id)] as [number, number | null]).filter((p): p is [number, number] => p[1] != null) }))} />
    </Card>
    <Card t="¿Cuánto se separan votos y escaños?" lead={<>Índice de desproporcionalidad de Gallagher: 0 si cada partido tuviera su parte exacta de votos en escaños. En {añoDe(es[k].clave)}, <b>{nf(m[k].gallagher, 1)}</b>; el más alto, {añoDe(es[maxG].clave)} ({nf(m[maxG].gallagher, 1)}), y el más bajo, {añoDe(es[minG].clave)} ({nf(m[minG].gallagher, 1)}).</>}>
      <LineChart titulo="Índice de desproporcionalidad de Gallagher" alto={220} fy={y => nf(y, 0)} {...ej} yMin={0} series={[{ id: 'g', nombre: 'Gallagher', color: '#d9e4ec', datos: m.map((x, i) => [i, x.gallagher] as [number, number]) }]} />
    </Card>
    <Card t="Provincias o D'Hondt" lead={<>Escaños que cambiarían de manos en cada elección: primero por repartir en provincias en vez de en un solo distrito, y después por usar D'Hondt en vez del proporcional puro. {(() => { const n = m.filter(x => x.prov > x.form).length; return n === es.length ? `Las provincias pesan más en las ${n} elecciones.` : `Las provincias pesan más en ${n} de las ${es.length} elecciones.` })()}</>}>
      <ColApiladas titulo="Escaños que se mueven al cambiar el sistema" xs={es.map(e => e.clave.slice(0, 4) + (e.clave.length > 4 ? e.clave[4].toLowerCase() : ''))} cadaX={3} fy={y => nf(y)} unidad="escaños" alto={220} tramos={[
        { id: 'p', nombre: 'Por las provincias', color: '#d9e4ec', v: m.map(x => x.prov) },
        { id: 'f', nombre: 'Por la fórmula D\'Hondt', color: '#7d8c99', v: m.map(x => x.form) },
      ]} />
    </Card>
    <Card t="Cuántos partidos cuentan" lead={<>Número efectivo de partidos en el Congreso (pondera cada partido por sus escaños). En {añoDe(es[k].clave)}, <b>{nf(m[k].nep, 1)}</b>; el máximo fue {añoDe(es[maxN].clave)} ({nf(m[maxN].nep, 1)}).</>}>
      <LineChart titulo="Número efectivo de partidos en el Congreso" alto={220} fy={y => nf(y, 1)} {...ej} yMin={0} series={[{ id: 'n', nombre: 'Partidos efectivos', color: '#d9e4ec', datos: m.map((x, i) => [i, x.nep] as [number, number]) }]} />
    </Card>
    <Card t="Cuánto votan los dos primeros" lead={<>Suma del porcentaje de voto de los dos partidos más votados. En {añoDe(es[k].clave)}, el {pct(m[k].dos)}.</>}>
      <LineChart titulo="Porcentaje de voto de los dos partidos más votados" alto={220} fy={y => pct(y, 0)} {...ej} series={[{ id: 's', nombre: 'Dos primeros', color: '#d9e4ec', datos: m.map((x, i) => [i, x.dos] as [number, number]) }]} />
    </Card>
    <Card t="Participación" lead={<>La más alta, {añoDe(pMax.e.clave)} ({pct(pMax.e.participacion!, 2)}); la más baja, {añoDe(pMin.e.clave)} ({pct(pMin.e.participacion!, 2)}).{ultRes && <> En {añoDe(ultRes.clave)} votó el {pct(ultRes.participacion ?? 0, 2)} de los residentes en España; falta el voto exterior, así que no sale en la línea.</>}</>}>
      <LineChart titulo="Participación en las generales" alto={220} fy={y => pct(y, 0)} {...ej} yMin={60} series={[{ id: 'p', nombre: 'Participación', color: '#d9e4ec', datos: comp.map(x => [x.i, x.e.participacion!] as [number, number]) }]} />
    </Card>
  </div>
}
