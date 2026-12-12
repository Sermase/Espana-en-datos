// Ayudas para las frases de «Curiosidades»: todo se calcula con el dato, nunca se escribe a mano para un caso.
export type S = (number | null)[]
export type Paises = { años: string[]; series: Record<string, S>; nombres?: Record<string, string> }
const AGREGADOS = /^(EU|EA|EU27|EA20|EU27_2020|EA19|EU28)/
/** último valor con dato: [índice, valor] */
export const ultimo = (s?: S | null): [number, number] | null => { if (!s) return null; for (let i = s.length - 1; i >= 0; i--) if (s[i] != null && Number.isFinite(s[i]!)) return [i, s[i]!]; return null }
/** primer valor con dato */
export const primero = (s?: S | null): [number, number] | null => { if (!s) return null; for (let i = 0; i < s.length; i++) if (s[i] != null && Number.isFinite(s[i]!)) return [i, s[i]!]; return null }
/** máximo y mínimo de una serie: [índice, valor] */
export const extremo = (s: S | undefined, max = true): [number, number] | null => {
  let r: [number, number] | null = null
  s?.forEach((v, i) => { if (v != null && Number.isFinite(v) && (!r || (max ? v > r[1] : v < r[1]))) r = [i, v] })
  return r
}
/** puesto de un país en el último año en que tiene dato España (o el país pedido), entre países (sin agregados) */
export function puesto(p: Paises | undefined, geo = 'ES', mayorPrimero = true) {
  if (!p) return null
  const u = ultimo(p.series[geo]); if (!u) return null
  const [i] = u
  const lista = Object.entries(p.series).filter(([g, s]) => !AGREGADOS.test(g) && s[i] != null).map(([g, s]) => ({ g, v: s[i]!, n: p.nombres?.[g] ?? g })).sort((a, b) => mayorPrimero ? b.v - a.v : a.v - b.v)
  const k = lista.findIndex(x => x.g === geo)
  return k < 0 ? null : { puesto: k + 1, de: lista.length, año: p.años[i], primero: lista[0], ultimo: lista.at(-1)!, ue: p.series.EU27_2020?.[i] ?? null, v: u[1] }
}
