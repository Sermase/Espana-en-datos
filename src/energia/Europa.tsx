import { useEffect, useState, type ReactNode } from 'react'
import { Apiladas, nf } from '../graficos'
import { Liston } from '../comun/Liston'

type S = (number | null)[]
type Europa = {
  dependencia?: { años: string[]; series: Record<string, S>; nombres: Record<string, string> }
  renovables?: { años: string[]; nombres: Record<string, string>; tipos: Record<string, Record<string, S>> }
  primaria?: { años: string[]; lista: { id: string; n: string; v: S }[] }
}
const ACC = '#ffb02e'
const COL: Record<string, string> = { 'C0000X0350-0370': '#6b5a4e', 'O4000XBIO': '#c98500', G3000: '#3987e5', N900H: '#9085e9', RA000: '#2fc6b3', E7000: '#d9e4ec', 'W6100_6220': '#b0a46f' }
const TIPO: Record<string, string> = { REN: 'Toda la energía', REN_ELC: 'Electricidad', REN_TRA: 'Transporte', REN_HEAT_CL: 'Calor y frío' }
const ult = (s: S | undefined): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return [i, s[i]!]; return null }

function Card({ t, lead, children, wide }: { t: string; lead?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`gcard ${wide ? 'is-wide' : ''}`}><h2>{t}</h2>{lead && <p className="lead">{lead}</p>}{children}</section>
}

/** Energía a largo plazo y frente a Europa: toda la energía primaria desde 1990, dependencia del exterior y renovables. */
export function Europa() {
  const [e, setE] = useState<Europa | null>(null)
  const [tipo, setTipo] = useState('REN'), [sel, setSel] = useState<string | null>(null)
  useEffect(() => { fetch('./data/europa.json').then(r => r.json()).then(setE, () => setE({})) }, [])
  if (!e) return <p className="note">Cargando…</p>
  const p = e.primaria?.lista.length ? e.primaria : undefined, dep = e.dependencia, ren = e.renovables
  const k = p ? p.años.length - 1 : 0, tot = p ? p.lista.reduce((a, x) => a + Math.max(0, x.v[k] ?? 0), 0) : 0
  const ud = ult(dep?.series.ES), ur = ult(ren?.tipos[tipo]?.ES)
  return <div className="graficos">
    {p && <Card t="Toda la energía, desde 1990" wide lead={<>La energía primaria que consume España, por fuente (no solo electricidad: también la gasolina, el gasóleo o el gas de las casas). En {p.años[k]}: {p.lista.filter(x => (x.v[k] ?? 0) > 0).sort((a, b) => (b.v[k] ?? 0) - (a.v[k] ?? 0)).slice(0, 3).map((x, i) => <span key={x.id}>{i ? ', ' : ''}{x.n.toLowerCase()} <b>{nf((x.v[k] ?? 0) / tot * 100, 0)} %</b></span>)}. Toca una franja.</>}>
      <Apiladas titulo="Energía primaria por fuente, % del total" xs={p.años.map(Number)} fx={v => String(v)} fy={v => `${nf(v, 0)} %`} pct alto={280} sel={sel} onSel={setSel}
        capas={p.lista.filter(x => x.id !== 'E7000').map(x => ({ id: x.id, nombre: x.n, color: COL[x.id] ?? ACC, v: x.v.map(v => Math.max(0, v ?? 0)) }))} />
      <p className="nota">Eurostat, balance energético (consumo interior bruto, en toneladas equivalentes de petróleo). La nuclear se cuenta por el calor que produce el reactor, no por la electricidad que sale.</p>
    </Card>}
    {dep && ud && <Card t="Cuánta energía compramos fuera" wide lead={<>España importa el <b>{nf(ud[1], 0)} %</b> de la energía que usa ({dep.años[ud[0]]}). Cuanto más a la derecha, más dependiente. Dale al botón.</>}>
      <Liston años={dep.años} series={dep.series} nombres={dep.nombres} acc={ACC} titulo="Dependencia energética, % de la energía que se importa" dec={0} paso={20} desde={0}
        frase={(a, v, r, t) => v != null ? <>En {a}, {nf(v, 0)} %: {r - 1} {r - 1 === 1 ? 'país depende' : 'países dependen'} más de fuera, de {t}.</> : null} />
      <p className="nota">Eurostat (nrg_ind_id): importaciones netas entre la energía disponible. Puede pasar del 100 % si un país acumula reservas.</p>
    </Card>}
    {ren && ur && <Card t="La parte renovable" wide lead={<>{TIPO[tipo]}: el <b>{nf(ur[1], 1)} %</b> en España ({ren.años[ur[0]]}). Elige qué mirar y dale al botón.</>}>
      <div className="chips">{Object.keys(TIPO).filter(t => ren.tipos[t]?.ES).map(t => <button key={t} className={tipo === t ? 'is-on' : ''} onClick={() => setTipo(t)}>{TIPO[t]}</button>)}</div>
      <Liston key={tipo} años={ren.años} series={ren.tipos[tipo]} nombres={ren.nombres} acc={ACC} titulo={`Parte renovable, ${TIPO[tipo].toLowerCase()}`} dec={1} paso={20} meta={tipo === 'REN' ? 42.5 : null} metaTxt="meta 2030 de la UE: 42,5 %"
        frase={(a, v, r, t) => v != null ? <>En {a}, {nf(v, 1)} %: puesto {r} de {t}.</> : null} />
      <p className="nota">Eurostat (nrg_ind_ren), con las reglas de cálculo de la directiva de renovables.</p>
    </Card>}
    {!p && !dep && !ren && <p className="note">Eurostat aún no ha enviado estos datos.</p>}
  </div>
}
