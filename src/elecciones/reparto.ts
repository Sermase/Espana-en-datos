/** Repartos de escaños. Todo se calcula con los votos de la fuente; nada se ajusta a mano. */
export type Partido = { id: string; nombre: string; votos: number; escanos: number; dif: number | null; color: string | null }
export type Sistema = 'real' | 'dhondt' | 'proporcional'

/** D'Hondt: cada escaño va al partido con mayor cociente votos / (escaños ya ganados + 1). */
export function dhondt(v: number[], S: number) {
  const e = v.map(() => 0)
  for (let s = 0; s < S; s++) { let b = 0; for (let i = 1; i < v.length; i++) if (v[i] / (e[i] + 1) > v[b] / (e[b] + 1)) b = i; e[b]++ }
  return e
}
/** Proporcional puro (cuota Hare y restos mayores): cada partido recibe su parte exacta, redondeada. */
export function hare(v: number[], S: number) {
  const T = v.reduce((a, b) => a + b, 0), q = T / S
  const e = v.map(x => Math.floor(x / q)), falta = S - e.reduce((a, b) => a + b, 0)
  v.map((x, i) => [x / q - e[i], i] as const).sort((a, b) => b[0] - a[0]).slice(0, falta).forEach(([, i]) => e[i]++)
  return e
}
/** Escaños por partido con un sistema, en el mismo orden que `ps`. La barrera se mide sobre los votos válidos (incluye el blanco, como la ley). */
export function repartir(ps: Partido[], sistema: Sistema, barrera: boolean, validos: number) {
  if (sistema === 'real') return ps.map(p => p.escanos)
  const v = ps.map(p => (barrera && p.votos < validos * 0.03 ? 0 : p.votos))
  return sistema === 'dhondt' ? dhondt(v, 350) : hare(v, 350)
}
/** Colores de partido legibles sobre fondo oscuro: los muy oscuros se aclaran un poco. */
export function vivo(c: string | null) {
  if (!c) return '#8a9aa6'
  const [r, g, b] = c.match(/\w\w/g)!.map(h => parseInt(h, 16))
  const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  if (L >= 0.32) return c
  const k = (0.32 - L) / 0.32 * 0.55
  return `rgb(${[r, g, b].map(x => Math.round(x + (255 - x) * k)).join(',')})`
}
