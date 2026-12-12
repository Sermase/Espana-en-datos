// Salida, mediodía y puesta del sol (algoritmo simplificado de la NOAA), en minutos UTC del día dado. Lo usan la página «Horas de sol» y la cinta de la portada.
const RAD = Math.PI / 180
export function sol(dia, lat, lon) {
  const ini = Date.UTC(dia.getUTCFullYear(), 0, 1), N = Math.floor((dia.getTime() - ini) / 864e5) + 1
  const g = 2 * Math.PI / 365 * (N - 1)
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))
  const de = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)
  const c = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(de)) - Math.tan(lat * RAD) * Math.tan(de)
  const ha = Math.acos(Math.max(-1, Math.min(1, c))) / RAD
  return { sale: 720 - 4 * (lon + ha) - eq, mediodia: 720 - 4 * lon - eq, pone: 720 - 4 * (lon - ha) - eq }
}
