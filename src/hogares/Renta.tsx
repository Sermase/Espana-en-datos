import { useEffect, useMemo, useState } from 'react'
import { nf } from '../graficos'

/**
 * «¿Dónde está tu hogar?»: con los ingresos netos del hogar y quién vive en él, la renta equivalente (escala de la OCDE modificada:
 * 1 el primer adulto, 0,5 cada persona más de 14 años, 0,3 cada menor) y el lugar que ocupa entre toda la población de España,
 * interpolando los puntos de corte de Eurostat (ilc_di01, encuesta de condiciones de vida). Nada sale del navegador.
 */
type R = { año: string; es: [number, number][]; ue: [number, number][]; mediana: number | null }

/** Percentil (0-100) de una renta equivalente con los puntos de corte; por encima del 99 se queda en «más del 99». */
function percentil(p: [number, number][], v: number) {
  const pts: [number, number][] = [[0, 0], ...p]
  if (v >= pts.at(-1)![1]) return 99.5
  for (let i = 1; i < pts.length; i++) if (v < pts[i][1]) { const [p0, v0] = pts[i - 1], [p1, v1] = pts[i]; return p0 + ((v - v0) / (v1 - v0 || 1)) * (p1 - p0) }
  return 99.5
}

export function Renta({ acc }: { acc: string }) {
  const [r, setR] = useState<R | null>(null)
  useEffect(() => { fetch('./data/renta.json').then(x => (x.ok ? x.json() : null)).then(setR, () => {}) }, [])
  const [mes, setMes] = useState(2200), [adultos, setAdultos] = useState(2), [ninos, setNinos] = useState(1)
  const unidades = 1 + 0.5 * (adultos - 1) + 0.3 * ninos
  const equiv = (mes * 12) / unidades
  const p = useMemo(() => (r ? percentil(r.es, equiv) : null), [r, equiv])
  const pUE = useMemo(() => (r?.ue.length ? percentil(r.ue, equiv) : null), [r, equiv])
  if (!r || p == null) return null
  const encima = Math.max(0, Math.min(99, Math.floor(p)))
  const pobreza = r.mediana ? r.mediana * 0.6 : null
  const txt = p >= 99.5 ? 'más que el 99 %' : `más que el ${nf(encima)} %`
  return (
    <section className="gcard is-wide renta">
      <h2>¿Dónde está tu hogar?</h2>
      <p className="lead">Pon lo que entra en casa al mes, ya neto (sueldos, pensiones, prestaciones…; con pagas extra, repártelas entre los doce meses), y quién vive en ella. Se calcula como lo hace Eurostat: la renta de cada persona del hogar teniendo en cuenta que dos no gastan el doble que uno. No se guarda ni se envía nada.</p>
      <div className="renta-mando">
        <label>Ingresos netos del hogar al mes<span className="renta-eur"><input type="number" inputMode="numeric" min={0} step={50} value={mes} onChange={e => setMes(Math.max(0, +e.target.value || 0))} />€</span></label>
        <label>Personas de 14 años o más<span className="renta-num"><button onClick={() => setAdultos(a => Math.max(1, a - 1))} aria-label="Una menos">−</button><b>{adultos}</b><button onClick={() => setAdultos(a => Math.min(8, a + 1))} aria-label="Una más">+</button></span></label>
        <label>Menores de 14<span className="renta-num"><button onClick={() => setNinos(a => Math.max(0, a - 1))} aria-label="Uno menos">−</button><b>{ninos}</b><button onClick={() => setNinos(a => Math.min(8, a + 1))} aria-label="Uno más">+</button></span></label>
      </div>
      <div className="renta-gente" role="img" aria-label={`Tu hogar tiene más renta por persona que ${encima} de cada 100 personas en España`}>
        {Array.from({ length: 100 }, (_, i) => <i key={i} className={i < encima ? 'is-debajo' : i === encima ? 'is-tu' : ''} style={{ ['--c' as string]: acc, transitionDelay: `${i * 6}ms` }} />)}
      </div>
      <p className="lead">
        Tu renta equivalente es de <b>{nf(Math.round(equiv))} € al año</b> por persona: tu hogar ingresa {txt} de la población de España{pUE != null ? <>, y {pUE >= 99.5 ? 'más que el 99 %' : `más que el ${nf(Math.floor(pUE))} %`} de la población de la UE</> : null}.
        {pobreza && equiv < pobreza ? <> Está por debajo del umbral de riesgo de pobreza ({nf(Math.round(pobreza))} € al año, el 60 % de la mediana).</> : r.mediana ? <> La mediana de España es {nf(r.mediana)} €: la mitad está por encima y la mitad por debajo.</> : null}
      </p>
      <p className="note">Encuesta de condiciones de vida de {r.año} (Eurostat, con datos del INE): mide la renta del año anterior a la encuesta. Puntos de corte de deciles, cuartiles y de los percentiles 1-5 y 95-99; lo de en medio se interpola en línea recta. Es renta, no patrimonio.</p>
    </section>
  )
}
