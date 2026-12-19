import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { Mapa3D, type Punto3D } from '../geo/Mapa3D'
import { Barras, nf } from '../graficos'
import { Holo3D, type Modelo } from '../holo3d/Holo3D'
import { eolica, hidraulica, nuclear, red as torre, solar, termica } from '../holo3d/modelos'
import { MapaCentrales, corto, type PuntoCentral, type Red } from './MapaCentrales'

/**
 * Las centrales eléctricas (Wikidata, scripts/centrales.mjs) sobre el mapa de Caudal: un punto de luz por central,
 * del color de su tecnología y del tamaño de su potencia, con ficha en el panel. El botón «3D» las levanta en
 * columnas sobre la España holográfica.
 */
type Central = { id: string; n: string | null; lon: number; lat: number; mw: number; tec: string; desde: string | null; wd?: string }
type Datos = { fecha: string; fuentes?: { osm: boolean; wikidata: boolean }; instalada?: { mes: string; fuente?: 'ree' | 'eurostat'; tec: Record<string, number> } | null; centrales: Central[] }
const TECS: { id: string; n: string; c: string }[] = [
  { id: 'nuclear', n: 'Nuclear', c: '#a99cff' }, { id: 'hidraulica', n: 'Hidráulica', c: '#4f9dff' }, { id: 'eolica', n: 'Eólica', c: '#2fe0c4' },
  { id: 'solar', n: 'Solar', c: '#ffd23f' }, { id: 'ciclo', n: 'Ciclo combinado', c: '#ff7a3d' }, { id: 'carbon', n: 'Carbón', c: '#aeb6bf' },
  { id: 'termica', n: 'Térmica, cogeneración y diésel', c: '#ff9f6e' }, { id: 'biomasa', n: 'Biomasa y residuos', c: '#6fdc6f' }, { id: 'otra', n: 'Otras', c: '#e07ab8' },
]
const T = Object.fromEntries(TECS.map(t => [t.id, t]))
const nombre = (c: Central) => c.n ?? `${T[c.tec]?.n ?? 'Central'} sin nombre`
/** Holograma de la central según su tecnología (los modelos de alambre de holo3d). */
const MODELO: Record<string, () => Modelo> = {
  nuclear: () => nuclear(), hidraulica: () => hidraulica(0.6), eolica: () => eolica(0.7), solar: () => solar(0.75),
  ciclo: () => termica(1, 0.6), carbon: () => termica(2, 0.3), termica: () => termica(1, 0.45), biomasa: () => termica(1, 0.3), otra: () => torre(0.5),
}
/** Títulos de la potencia instalada de Red Eléctrica → nuestras tecnologías. */
const tecREE = (t: string) => t in T ? t : /solar/i.test(t) ? 'solar' : /nuclear/i.test(t) ? 'nuclear' : /hidr|bombeo/i.test(t) ? 'hidraulica' : /e[oó]lica/i.test(t) ? 'eolica'
  : /ciclo combinado/i.test(t) ? 'ciclo' : /carb[oó]n/i.test(t) ? 'carbon' : /residuo|renovable|biomas|biog/i.test(t) ? 'biomasa' : /cogenera|di[eé]sel|turbina|fuel|motor/i.test(t) ? 'termica' : 'otra'
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const ALTO = () => (innerWidth < 900 ? 470 : 640)

export function Centrales() {
  const [d, setD] = useState<Datos | null>(null), [err, setErr] = useState(false), [red, setRed] = useState<Red | null>(null)
  useEffect(() => {
    fetch('./data/centrales.json').then(r => (r.ok ? r.json() : Promise.reject())).then(setD, () => setErr(true))
    fetch('./data/red.json').then(r => (r.ok ? r.json() : null)).then(setRed, () => {})
  }, [])
  const [fuera, setFuera] = useState<Set<string>>(new Set()), [sel, setSel] = useState<string | null>(null), [ver3d, setVer3d] = useState(false)
  const cs = useMemo(() => d?.centrales ?? [], [d])
  const max = useMemo(() => Math.max(1, ...cs.map(c => c.mw)), [cs])
  const vis = useMemo(() => cs.filter(c => !fuera.has(c.tec)), [cs, fuera])
  const puntos: PuntoCentral[] = useMemo(() => vis.map(c => ({ id: c.id, n: nombre(c), lon: c.lon, lat: c.lat, mw: c.mw, color: T[c.tec]?.c ?? '#fff', pulso: c.tec === 'nuclear' })), [vis])
  const p3d: Punto3D[] = useMemo(() => vis.filter(c => c.mw >= 20).map(c => ({ id: c.id, n: nombre(c), lon: c.lon, lat: c.lat, h: Math.sqrt(c.mw / max), color: T[c.tec]?.c ?? '#fff' })), [vis, max])
  const inst = useMemo(() => { const o: Record<string, number> = {}; for (const [k, v] of Object.entries(d?.instalada?.tec ?? {})) o[tecREE(k)] = (o[tecREE(k)] ?? 0) + v; return o }, [d])
  const porTec = useMemo(() => TECS.map(t => { const x = cs.filter(c => c.tec === t.id); return { ...t, n_: x.length, mw: x.reduce((s, c) => s + c.mw, 0), inst: inst[t.id] ?? 0 } }).filter(t => t.n_ > 0), [cs, inst])
  const cober = useMemo(() => {
    if (d?.instalada?.fuente !== 'eurostat') return porTec
    const c = porTec.find(t => t.id === 'ciclo'), m = porTec.find(t => t.id === 'termica')
    const gas = c && m ? { ...c, n: 'Gas, fuel y cogeneración', mw: c.mw + m.mw, inst: c.inst + m.inst } : c
    return [...porTec.filter(t => t.id !== 'ciclo' && t.id !== 'termica'), ...(gas ? [gas] : [])]
  }, [porTec, d])
  useEffect(() => { if (!ver3d) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && setVer3d(false); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [ver3d])
  if (err) return <p className="note">El mapa de centrales no está disponible ahora mismo.</p>
  if (!d) return <p className="note">Cargando las centrales…</p>
  const mayor = cs[0], total = cs.reduce((s, c) => s + c.mw, 0), instTotal = Object.values(inst).reduce((a, b) => a + b, 0), totalVis = vis.reduce((s, c) => s + c.mw, 0)
  const top5 = cs.slice(0, 5).reduce((s, c) => s + c.mw, 0)
  const byId = new Map(cs.map(c => [c.id, c]))
  const alterna = (id: string) => setFuera(f => { const n = new Set(f); if (n.has(id)) n.delete(id); else n.add(id); if (n.size === porTec.length) return new Set(); if (sel && n.has(byId.get(sel)?.tec ?? '')) setSel(null); return n })
  const elegir = (id: string | null) => setSel(id)
  const s = sel ? byId.get(sel) : null
  const ficha = (c: Central) => {
    const t = T[c.tec], deSuTec = cs.filter(x => x.tec === c.tec), puestoTec = deSuTec.indexOf(c) + 1, mwTec = deSuTec.reduce((a, x) => a + x.mw, 0)
    return { t, puesto: cs.indexOf(c) + 1, puestoTec, nTec: deSuTec.length, parteTec: (c.mw / mwTec) * 100, parte: (c.mw / total) * 100 }
  }
  const tip = (p: PuntoCentral) => { const c = byId.get(p.id)!; return <><b>{corto(nombre(c))}</b><span style={{ color: T[c.tec]?.c }}>{T[c.tec]?.n}</span> · {nf(c.mw)} MW</> }
  return (
    <div className="graficos">
      <section className="gcard is-wide">
        <h2>Dónde está la potencia</h2>
        <p className="lead">
          {nf(cs.length)} centrales con su potencia, {nf(total / 1000, 1)} GW entre todas{instTotal ? <>: el {nf((total / instTotal) * 100, 0)} % de los {nf(instTotal / 1000, 1)} GW instalados en España según {d.instalada?.fuente === 'eurostat' ? `Eurostat (${d.instalada.mes.slice(0, 4)})` : `Red Eléctrica (${MES[+d.instalada!.mes.slice(5, 7) - 1]} de ${d.instalada!.mes.slice(0, 4)})`}</> : null}.
          {' '}La mayor es <b>{corto(nombre(mayor))}</b> ({nf(mayor.mw)} MW, {T[mayor.tec]?.n.toLowerCase()}); las cinco mayores suman el {nf((top5 / total) * 100, 0)} % de lo que hay en el mapa.
          {' '}Cada punto es una central (el color, su tecnología; el tamaño, su potencia) y de fondo va la red de alta tensión. Las nucleares laten.
        </p>
        <div className="chips" role="group" aria-label="Tecnologías">
          {porTec.map(t => <button key={t.id} className={fuera.has(t.id) ? '' : 'is-on'} aria-pressed={!fuera.has(t.id)} onClick={() => alterna(t.id)} style={{ ['--c' as string]: t.c }}><i className="chip-punto" style={{ background: t.c }} />{t.n} <small>{nf(t.n_)}</small></button>)}
        </div>
        <div className="cen-mapa" style={{ ['--alto' as string]: `${ALTO()}px` }}>
          <MapaCentrales puntos={puntos} sel={sel} onSel={elegir} tip={tip} red={red} rios={porTec.every(t => t.id === 'hidraulica' || fuera.has(t.id)) && !fuera.has('hidraulica')} alto={ALTO()} on3D={() => setVer3d(true)}
            etiqueta={`Mapa de ${puntos.length} centrales eléctricas de España: tamaño según potencia y color según tecnología`} />
          <aside className="cen-panel">
            <AnimatePresence mode="wait">
              {s ? (() => { const f = ficha(s); return (
                <motion.div key={s.id} className="cen-ficha is-sel" style={{ ['--c' as string]: f.t?.c }} role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .22 }}>
                  <button className="cen-x" onClick={() => setSel(null)} aria-label="Cerrar la ficha"><X size={16} /></button>
                  <div className="cen-holo"><Holo3D key={s.id} modelo={(MODELO[s.tec] ?? MODELO.otra)()} color={f.t?.c ?? '#ffb02e'} alto={innerWidth < 900 ? 150 : 190} etiqueta={`Holograma de ${nombre(s)}`} /></div>
                  <h3>{nombre(s)}</h3>
                  <span className="cen-tec">{f.t?.n}{s.desde ? ` · en servicio desde ${s.desde}` : ''}</span>
                  <div className="cen-mw">{nf(s.mw)} <small>MW</small></div>
                  <div className="cen-equiv">
                    <div><b>{nf(f.puesto)}.ª</b>de {nf(cs.length)} por potencia</div>
                    <div><b>{f.nTec > 1 ? `${nf(f.puestoTec)}.ª` : 'Única'}</b>{f.nTec > 1 ? `de ${nf(f.nTec)} de su tipo` : 'de su tipo en el mapa'}</div>
                    <div><b>{nf(f.parte, f.parte < 1 ? 2 : 1)} %</b>de toda la potencia del mapa</div>
                    <div><b>{nf(f.parteTec, f.parteTec < 1 ? 2 : 1)} %</b>de la de su tecnología</div>
                  </div>
                  {s.tec === 'carbon' && <p className="cen-aviso">Casi todas las térmicas de carbón de España han cerrado o parado desde 2020; Wikidata no siempre lo tiene al día.</p>}
                </motion.div>
              ) })() : (
                <motion.div key="nada" className="cen-ficha" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <h3>{nf(vis.length)} centrales a la vista</h3>
                  <div className="cen-mw">{nf(totalVis / 1000, 1)} <small>GW</small></div>
                  <p>Toca un punto del mapa o una de la lista para ver su ficha. El botón «3D» las levanta en columnas.</p>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="cen-lista">
              <h3>Las de más potencia</h3>
              <ol>
                {vis.slice(0, 25).map(c => (
                  <li key={c.id}>
                    <button className={sel === c.id ? 'is-on' : ''} style={{ ['--c' as string]: T[c.tec]?.c }} onClick={() => setSel(sel === c.id ? null : c.id)} aria-pressed={sel === c.id}>
                      <i /><span>{corto(nombre(c))}</span><em>{nf(c.mw)} MW</em>
                      <span className="cen-barra"><span style={{ width: `${(c.mw / max) * 100}%` }} /></span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
        <p className="note">Centrales y red de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL){d.fuentes?.wikidata !== false ? ', completadas con Wikidata (CC0)' : ''}; potencia instalada de {d.instalada?.fuente === 'eurostat' ? 'Eurostat' : 'Red Eléctrica'}. Son bases abiertas que mantienen voluntarios, no el registro oficial: faltan centrales (sobre todo parques pequeños) y algunas potencias o cierres no están al día. Sirve para ver dónde está la potencia grande, no para sumarla al megavatio.</p>
      </section>
      <section className="gcard">
        {instTotal ? <>
          <h2>Lo que está en el mapa y lo que hay</h2>
          <p className="lead">Potencia de las centrales del mapa frente a la instalada según {d.instalada?.fuente === 'eurostat' ? `Eurostat (${d.instalada.mes.slice(0, 4)}; las del mapa son de hoy)` : 'Red Eléctrica'}. Lo que más falta son parques solares y eólicos pequeños: son miles y muchos no tienen la potencia apuntada.{d.instalada?.fuente === 'eurostat' ? ' Eurostat cuenta además la de los autoproductores (placas en tejados y naves), que no son centrales.' : ''}</p>
          <ul className="cen-cober">
            {[...cober].filter(t => t.inst > 0).sort((a, b) => b.inst - a.inst).map(t => { const p = Math.min(1, t.mw / t.inst); return (
              <li key={t.id} style={{ ['--c' as string]: t.c }}>
                <span className="cen-cober-n"><i />{t.n}</span>
                <span className="cen-cober-v"><b>{nf(t.mw / 1000, 1)}</b> de {nf(t.inst / 1000, 1)} GW · {t.mw >= t.inst ? 'todo' : `${nf(p * 100, 0)} %`}</span>
                <span className="cen-cober-b"><span style={{ width: `${(t.inst / Math.max(...cober.map(q => q.inst))) * 100}%` }}><span style={{ width: `${p * 100}%` }} /></span></span>
              </li>
            ) })}
          </ul>
        </> : <>
          <h2>Potencia en el mapa por tecnología</h2>
          <Barras titulo="Potencia por tecnología (centrales con dato)" fmt={v => `${nf(v / 1000, 1)} GW`} items={[...porTec].sort((a, b) => b.mw - a.mw).map(t => ({ id: t.id, nombre: t.n, sub: `${nf(t.n_)} centrales`, valor: t.mw, color: t.c }))} />
        </>}
      </section>
      <section className="gcard">
        <h2>Las diez mayores</h2>
        <Barras titulo="Las diez centrales de más potencia" fmt={v => `${nf(v)} MW`} items={cs.slice(0, 10).map(c => ({ id: c.id, nombre: corto(nombre(c)), sub: T[c.tec]?.n, valor: c.mw, color: T[c.tec]?.c, destacado: c.id === sel, onClick: () => { setSel(c.id); document.querySelector('.cen-mapa')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) } }))} />
      </section>
      <AnimatePresence>
        {ver3d && (
          <motion.div className="cen-3d" role="dialog" aria-modal="true" aria-label="Centrales en 3D" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <header>
              <div><h2>Las centrales, en holograma</h2><p>Cada columna es una central: tan alta como su potencia.</p></div>
              <button onClick={() => setVer3d(false)} aria-label="Cerrar la vista 3D"><X size={18} /></button>
            </header>
            <Mapa3D puntos={p3d} acento="#ffb02e" alto={0} altura={1.1} leyendaSoloAncha sel={sel} onSel={setSel}
              etiqueta={`Mapa en 3D de ${p3d.length} centrales eléctricas: columnas por potencia y color por tecnología`}
              leyenda={TECS.filter(t => porTec.some(q => q.id === t.id) && !fuera.has(t.id)).map(t => <span key={t.id}><i style={{ background: t.c, color: t.c }} />{t.n}</span>)}
              ficha={p => { const c = byId.get(p.id)!; return <>
                <b>{corto(nombre(c))}</b>
                <span className="m3d-sub" style={{ color: T[c.tec]?.c }}>{T[c.tec]?.n}</span>
                <div className="m3d-dato">{nf(c.mw)} MW</div>
                <span>La {nf(cs.indexOf(c) + 1)}.ª de más potencia de las {nf(cs.length)} del mapa.</span>
              </> }} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
