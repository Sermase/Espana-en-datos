import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ExternalLink, Hourglass, Landmark } from 'lucide-react'
import { Barras, nf } from '../graficos'
import { Fuentes } from '../Fuentes'
import { Curiosidades } from '../Curiosidades'
import { TEMAS } from '../temas'
import { PERIODOS, type PeriodoId } from './periodos'
import { Ilustracion } from './Ilustracion'
import { Mapa, type Yac } from './Mapa'

const ACC = TEMAS.find(t => t.id === 'historia')?.color ?? '#f0d9a8'
type Datos = { generado: string; total: number; cuenta: Record<PeriodoId, number>; yacimientos: Yac[] }
const ext = { target: '_blank', rel: 'noopener noreferrer' } as const

/** Línea del tiempo en escala logarítmica: cada marca es diez veces menos tiempo que la anterior. */
const L0 = Math.log10(1.6e6), L1 = Math.log10(2.1e3)
const xL = (hace: number) => ((L0 - Math.log10(hace)) / (L0 - L1)) * 100
const MARCAS = [{ h: 1e6, t: 'hace 1 millón de años' }, { h: 1e5, t: '100.000' }, { h: 1e4, t: '10.000' }, { h: 3025, t: '1000 a. C.' }]

function Linea({ per, onPer }: { per: PeriodoId; onPer: (p: PeriodoId) => void }) {
  return (
    <nav className="linea" aria-label="Periodos de la prehistoria">
      <div className="linea-barra" role="radiogroup">
        {PERIODOS.map(p => <button key={p.id} role="radio" aria-checked={per === p.id} className={`${per === p.id ? 'is-on' : ''} ${xL(p.hasta) - xL(p.desde) < 12 ? 'estrecho' : ''}`}
          style={{ left: `${xL(p.desde)}%`, width: `${xL(p.hasta) - xL(p.desde)}%` }} onClick={() => onPer(p.id)} title={`${p.nombre}: ${p.fechas}`}>
          <span className="l-largo">{p.nombre}</span><span className="l-corto">{p.corto}</span></button>)}
      </div>
      <div className="linea-marcas" aria-hidden="true">{MARCAS.map(m => <span key={m.h} style={{ left: `${xL(m.h)}%` }}>{m.t}</span>)}</div>
      <p className="linea-nota">Escala logarítmica: de una marca a la siguiente hay diez veces menos tiempo. El Paleolítico ocupa más del 99 % de la prehistoria.</p>
    </nav>
  )
}

export default function App() {
  const [d, setD] = useState<Datos | null>(null)
  const [per, setPer] = useState<PeriodoId>(() => (PERIODOS.find(p => p.id === location.hash.slice(1))?.id ?? 'pinf'))
  const [sel, setSel] = useState<string | null>(null)
  useEffect(() => { fetch('./data/yacimientos.json').then(r => r.json()).then(setD, () => setD({ generado: '', total: 0, cuenta: {} as Datos['cuenta'], yacimientos: [] })) }, [])
  const P = PERIODOS.find(p => p.id === per)!
  const ir = (p: PeriodoId) => { setPer(p); setSel(null); history.replaceState(null, '', `#${p}`) }
  const yac = d?.yacimientos ?? []
  const delPer = useMemo(() => yac.filter(y => y.p.includes(per)), [yac, per])
  // Yacimientos que cita el texto, en el orden del texto, sin repetir (un mismo sitio puede venir con dos títulos).
  const clave = useMemo(() => {
    const vistos = new Set<string>(), r: Yac[] = []
    const norm = (s: string) => s.toLowerCase().replace(/_/g, ' ')
    for (const t of P.ver) { const y = delPer.find(y => norm(y.w ?? '') === norm(t) || norm(y.n) === norm(t)); if (y && !vistos.has(y.id)) { vistos.add(y.id); r.push(y) } }
    for (const y of delPer) if (y.d && !vistos.has(y.id)) { vistos.add(y.id); r.push(y) }
    return r
  }, [P, delPer])
  const s = yac.find(y => y.id === sel)
  const idx = PERIODOS.findIndex(p => p.id === per)
  const pm = delPer.filter(y => y.pm).length
  // Curiosidades calculadas con los yacimientos
  const norte = (p: PeriodoId) => { const ys = yac.filter(y => y.p.includes(p)); return ys.length ? ys.filter(y => y.lat > 42).length / ys.length : 0 }
  const bal = (p: PeriodoId) => { const ys = yac.filter(y => y.p.includes(p)); return ys.length ? ys.filter(y => y.lon > 1.1 && y.lat > 38.5 && y.lat < 40.2).length / ys.length : 0 }
  const mas = d ? [...PERIODOS].sort((a, b) => (d.cuenta[b.id] ?? 0) - (d.cuenta[a.id] ?? 0))[0] : null
  return (
    <main className="eco">
      <header className="top">
        <div className="brand">
          <a className="home-link" href="../index.html">España en datos</a>
          <h1>Historia de España</h1>
          <p>Capítulo 1 · La prehistoria, del primer humano a la llegada de Roma</p>
        </div>
      </header>

      <Linea per={per} onPer={ir} />

      <section className="hist">
        <div className="hist-mapa">
          <Mapa yac={yac} periodo={per} sel={sel} onSel={setSel} color={ACC} />
          <div className="hist-pie">
            {d ? <span><b>{nf(delPer.length)}</b> {delPer.length === 1 ? 'yacimiento' : 'yacimientos'} de este periodo con coordenadas en Wikidata{pm > 0 && <>, {pm} {pm === 1 ? 'es' : 'son'} Patrimonio Mundial</>}</span> : <span>Cargando yacimientos…</span>}
            <span className="hist-ley"><i className="ley-clave" style={{ borderColor: ACC }} /> citado en el texto <i className="ley-punto" style={{ background: ACC }} /> otros</span>
          </div>
          {s && <div className="hist-ficha">
            <b>{s.n}</b>
            <span>{[...s.t, ...s.c].filter(Boolean).slice(0, 3).join(' · ') || 'Yacimiento arqueológico'}{s.pm ? ' · Patrimonio Mundial' : s.bic ? ' · Bien de Interés Cultural' : ''}</span>
            <span className="hist-enl">
              {s.w && <a href={`https://es.wikipedia.org/wiki/${encodeURIComponent(s.w.replace(/ /g, '_'))}`} {...ext}>Wikipedia <ExternalLink size={12} /></a>}
              <a href={`https://www.wikidata.org/wiki/${s.id}`} {...ext}>Wikidata <ExternalLink size={12} /></a>
            </span>
          </div>}
        </div>

        <AnimatePresence mode="wait">
          <motion.article key={per} className="hist-panel" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
            <div className="hist-cab">
              <Ilustracion id={per} color={ACC} />
              <div>
                <span className="hist-num">{idx + 1} de {PERIODOS.length}</span>
                <h2>{P.nombre}</h2>
                <p className="hist-fechas"><Hourglass size={14} /> {P.fechas} <small>(aproximado)</small></p>
                <p className="hist-quienes">{P.quienes}</p>
              </div>
            </div>
            {P.texto.map((t, i) => <p key={i} className="hist-texto">{t}</p>)}
            <ul className="hist-cambia" aria-label="Qué aparece">{P.cambia.map(c => <li key={c}>{c}</li>)}</ul>
            {clave.length > 0 && <div className="hist-ver">
              <h3><Landmark size={15} /> Dónde verlo</h3>
              <div className="hist-chips">{clave.slice(0, 10).map(y => <button key={y.id} className={sel === y.id ? 'is-on' : ''} onClick={() => setSel(sel === y.id ? null : y.id)}>{y.n.charAt(0).toUpperCase() + y.n.slice(1)}</button>)}</div>
            </div>}
            <div className="hist-nav">
              {idx > 0 && <button onClick={() => ir(PERIODOS[idx - 1].id)}>‹ {PERIODOS[idx - 1].nombre}</button>}
              {idx < PERIODOS.length - 1 && <button className="sig" onClick={() => ir(PERIODOS[idx + 1].id)}>{PERIODOS[idx + 1].nombre} ›</button>}
            </div>
          </motion.article>
        </AnimatePresence>
      </section>

      {d && d.total > 0 && <section className="hist-bloque">
        <h2>Lo que se ha documentado</h2>
        <p className="intro">Yacimientos de cada periodo que Wikidata recoge con coordenadas. Mide lo documentado, no lo que hubo: dólmenes, castros y túmulos se ven y se inventarian mejor que una cueva de hace un millón de años, y un mismo yacimiento puede estar en varios periodos.</p>
        <Barras titulo="Yacimientos con coordenadas en Wikidata, por periodo" fmt={v => nf(v)} limite={8} unidad="yacimientos" items={PERIODOS.map(p => ({ id: p.id, nombre: p.nombre, valor: d.cuenta[p.id] ?? 0, color: ACC, destacado: p.id === per, onClick: () => ir(p.id) }))} />
      </section>}

      {d && d.total > 0 && <Curiosidades titulo="¿Sabías que…?" items={[
        mas && <>El periodo con más yacimientos inventariados es <b>{mas.nombre}</b> ({nf(d.cuenta[mas.id])}), sobre todo por sus monumentos de piedra, fáciles de encontrar.</>,
        norte('hierro') > 0.25 && <><b>{nf(norte('hierro') * 100, 0)} %</b> de los yacimientos de la Edad del Hierro están al norte del paralelo 42, la tierra de los castros; en el Paleolítico inferior, {nf(norte('pinf') * 100, 0)} %.</>,
        bal('bronce') > 0.1 && <>Baleares reúne el <b>{nf(bal('bronce') * 100, 0)} %</b> de los yacimientos de la Edad del Bronce: torres, navetas y poblados talayóticos, muchos aún en pie.</>,
        <>De los {nf(d.total)} yacimientos prehistóricos con coordenadas, {nf(yac.filter(y => y.pm).length)} forman parte de un bien Patrimonio Mundial.</>,
      ]} />}

      <p className="nota-fin">Las fechas son horquillas aproximadas y cambian de una zona a otra. El periodo de cada yacimiento sale de lo que anota Wikidata (periodo, cultura o tipo de monumento); los yacimientos citados en el texto llevan una clasificación propia según la bibliografía general. Las ilustraciones son dibujos originales y genéricos, no copias de piezas concretas.</p>
      <Fuentes ids={[]} extra={[{ n: 'Wikidata (yacimientos arqueológicos de España, CC0)', u: 'https://www.wikidata.org/wiki/Q839954' }, { n: 'Natural Earth (contorno de los países vecinos)', u: 'https://www.naturalearthdata.com' }, { n: 'IGN (provincias)', u: 'https://www.ign.es' }]} />
    </main>
  )
}
