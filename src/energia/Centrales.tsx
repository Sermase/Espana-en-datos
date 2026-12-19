import { useEffect, useMemo, useState } from 'react'
import { Mapa3D, type Punto3D } from '../geo/Mapa3D'
import { Barras, nf } from '../graficos'

/**
 * Mapa holográfico de centrales eléctricas (Wikidata, scripts/centrales.mjs): una columna de luz por central,
 * del color de su tecnología y tan alta como su potencia. Al tocarla, la cámara vuela hasta ella.
 */
type Central = { id: string; n: string; lon: number; lat: number; mw: number; tec: string; desde: string | null }
const TECS: { id: string; n: string; c: string }[] = [
  { id: 'nuclear', n: 'Nuclear', c: '#a99cff' }, { id: 'hidraulica', n: 'Hidráulica', c: '#4f9dff' }, { id: 'eolica', n: 'Eólica', c: '#2fe0c4' },
  { id: 'solar', n: 'Solar', c: '#ffd23f' }, { id: 'ciclo', n: 'Ciclo combinado', c: '#ff7a3d' }, { id: 'carbon', n: 'Carbón', c: '#aeb6bf' },
  { id: 'termica', n: 'Térmica (fuel y gas)', c: '#ff9f6e' }, { id: 'biomasa', n: 'Biomasa y residuos', c: '#6fdc6f' }, { id: 'otra', n: 'Otras', c: '#e07ab8' },
]
const T = Object.fromEntries(TECS.map(t => [t.id, t]))

export function Centrales() {
  const [d, setD] = useState<{ fecha: string; centrales: Central[] } | null>(null), [err, setErr] = useState(false)
  useEffect(() => { fetch('./data/centrales.json').then(r => (r.ok ? r.json() : Promise.reject())).then(setD, () => setErr(true)) }, [])
  const [fuera, setFuera] = useState<Set<string>>(new Set()), [sel, setSel] = useState<string | null>(null)
  const max = useMemo(() => Math.max(1, ...(d?.centrales.map(c => c.mw) ?? [1])), [d])
  const puntos: Punto3D[] = useMemo(() => (d?.centrales ?? []).filter(c => !fuera.has(c.tec)).map(c => ({ id: c.id, n: c.n, lon: c.lon, lat: c.lat, h: Math.sqrt(c.mw / max), color: T[c.tec]?.c ?? '#fff' })), [d, fuera, max])
  const porTec = useMemo(() => TECS.map(t => { const cs = (d?.centrales ?? []).filter(c => c.tec === t.id); return { ...t, n_: cs.length, mw: cs.reduce((s, c) => s + c.mw, 0) } }).filter(t => t.n_ > 0), [d])
  if (err) return <p className="note">El mapa de centrales no está disponible ahora mismo.</p>
  if (!d) return <p className="note">Cargando las centrales…</p>
  const cs = d.centrales, mayor = cs[0], total = cs.reduce((s, c) => s + c.mw, 0)
  const top5 = cs.slice(0, 5).reduce((s, c) => s + c.mw, 0)
  const byId = new Map(cs.map(c => [c.id, c]))
  const alterna = (id: string) => setFuera(f => { const n = new Set(f); if (n.has(id)) n.delete(id); else n.add(id); if (n.size === porTec.length) return new Set(); return n })
  return (
    <div className="graficos">
      <section className="gcard is-wide">
        <h2>Las centrales, en holograma</h2>
        <p className="lead">
          {nf(cs.length)} centrales con su potencia en Wikidata, {nf(total / 1000, 1)} GW entre todas. La mayor es <b>{mayor.n}</b> ({nf(mayor.mw)} MW, {T[mayor.tec]?.n.toLowerCase()}); las cinco mayores suman el {nf((top5 / total) * 100, 0)} % de lo que hay en el mapa.
          {' '}Cada columna es una central: el color, su tecnología; la altura, su potencia.
        </p>
        <div className="chips" role="group" aria-label="Tecnologías">
          {porTec.map(t => <button key={t.id} className={fuera.has(t.id) ? '' : 'is-on'} aria-pressed={!fuera.has(t.id)} onClick={() => alterna(t.id)} style={{ ['--c' as string]: t.c }}><i className="chip-punto" style={{ background: t.c }} />{t.n} <small>{nf(t.n_)}</small></button>)}
        </div>
        <Mapa3D puntos={puntos} acento="#ffb02e" etiqueta={`Mapa en 3D de ${puntos.length} centrales eléctricas de España: columnas por potencia y color por tecnología`} sel={sel} onSel={setSel} alto={innerWidth < 700 ? 440 : 560} altura={1.1} leyendaSoloAncha
          ficha={p => { const c = byId.get(p.id)!; return <>
            <b>{c.n}</b>
            <span style={{ color: T[c.tec]?.c }}>{T[c.tec]?.n}</span>{c.desde ? <> · desde {c.desde}</> : null}
            <div className="m3d-dato">{nf(c.mw)} MW</div>
            <span>La {nf(cs.indexOf(c) + 1)}.ª de más potencia de las {nf(cs.length)} del mapa.</span>
            {c.tec === 'carbon' && <span className="m3d-aviso">Casi todas las de carbón de España han cerrado o parado desde 2020; Wikidata no siempre lo tiene al día.</span>}
          </> }}
          leyenda={TECS.filter(t => porTec.some(q => q.id === t.id) && !fuera.has(t.id)).map(t => <span key={t.id}><i style={{ background: t.c, color: t.c }} />{t.n}</span>)} />
        <p className="note">Datos de Wikidata (CC0), una base abierta que mantienen voluntarios: no es el registro oficial, faltan centrales (sobre todo parques pequeños) y algunas potencias no están al día. Sirve para ver dónde está la potencia grande, no para sumarla al megavatio.</p>
      </section>
      <section className="gcard">
        <h2>Potencia en el mapa por tecnología</h2>
        <Barras titulo="Potencia por tecnología (centrales con dato)" fmt={v => `${nf(v / 1000, 1)} GW`} items={[...porTec].sort((a, b) => b.mw - a.mw).map(t => ({ id: t.id, nombre: t.n, sub: `${nf(t.n_)} centrales`, valor: t.mw, color: t.c }))} />
      </section>
      <section className="gcard">
        <h2>Las diez mayores</h2>
        <Barras titulo="Las diez centrales de más potencia" fmt={v => `${nf(v)} MW`} items={cs.slice(0, 10).map(c => ({ id: c.id, nombre: c.n, sub: T[c.tec]?.n, valor: c.mw, color: T[c.tec]?.c, destacado: c.id === sel, onClick: () => { setSel(c.id); document.querySelector('.m3d')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) } }))} />
      </section>
    </div>
  )
}
