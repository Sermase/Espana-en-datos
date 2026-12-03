// Sonda de tres temas (2): estructura de las tablas elegidas del INE y de Eurostat. Escribe fuentes/sonda-tres2.json.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const out = { ine: {}, est: {} }
const T = (ms) => AbortSignal.timeout(ms)
const INE = 'https://servicios.ine.es/wstempus/js/ES'
for (const id of [73022, 39374, 73020, 302, 13913, 13915, 13916, 24463, 60272, 70177, 60273, 82126, 82131, 82132, 4721]) {
  try { const d = await (await fetch(`${INE}/DATOS_TABLA/${id}?nult=2`, { signal: T(120000) })).json(); out.ine[id] = { n: d.length, s: d.slice(0, 14).map(x => x.Nombre + ' = ' + (x.Data ?? []).map(v => `${v.Valor}@${v.Anyo}${v.FK_Periodo ? '/' + v.FK_Periodo : ''}`).join(', ')), ult: d.slice(-4).map(x => x.Nombre) } } catch (e) { out.ine[id] = String(e.message) }
}
const EST = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
for (const [c, q] of [['env_bio4', 'unit=PC&lastTimePeriod=1'], ['lan_lcv_ovw', 'unit=PC&lastTimePeriod=1'], ['ilc_scp03', 'geo=ES&geo=EU27_2020&lastTimePeriod=1'], ['urb_ctour', 'lastTimePeriod=3'], ['for_area', 'geo=ES'], ['env_bio2', 'geo=ES'], ['cult_emp_sex', 'geo=ES&geo=EU27_2020&sex=T'], ['sts_rb_q', 'geo=ES&lastTimePeriod=8'], ['bd_size', 'geo=ES&sizeclas=TOTAL&lastTimePeriod=1']]) {
  try { const r = await fetch(`${EST}${c}?lang=en&${q}`, { signal: T(150000) }); const j = await r.json(); out.est[c] = r.ok ? { dims: Object.fromEntries(Object.entries(j.dimension).map(([d, v]) => [d, Object.entries(v.category.label).slice(0, 60).map(([a, b]) => a + '=' + b.slice(0, 50))])), size: j.size, n: Object.keys(j.value).length } : JSON.stringify(j).slice(0, 300) } catch (e) { out.est[c] = String(e.message) }
}
writeFileSync(here('../fuentes/sonda-tres2.json'), JSON.stringify(out, null, 1)); console.log('ok')
