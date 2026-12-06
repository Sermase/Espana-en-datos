import type { CSSProperties, ReactNode } from 'react'
import resumen from '../resumen.json'

/**
 * Micrográfico de cada tarjeta de tema: un dibujo pequeño que explica el dato de un vistazo (el anillo del agua
 * se llena hasta el % de los embalses, la batería de Coches hasta el % de enchufables). Sale de src/resumen.json.
 * Las animaciones son CSS: arrancan cuando la tarjeta entra en pantalla (.is-vista) y se quedan quietas con
 * reducir movimiento.
 */
const R = resumen as unknown as Record<string, Record<string, unknown>>
const n = (t: string, k: string) => Number(R[t]?.[k] ?? 0)
const par = (t: string, k: string) => (R[t]?.[k] as [string, number] | undefined)?.[1] ?? 0
const lim = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export function Micro({ id, c }: { id: string; c: string }) {
  const S = (p: { children: ReactNode }) => <svg viewBox="0 0 96 76" className="micro" aria-hidden>{p.children}</svg>
  const barX = (x: number, y: number, w: number, h: number, fill: string, d = 0, op = 1, der = false) =>
    <rect x={x} y={y} width={Math.max(0, w)} height={h} rx={3} fill={fill} fillOpacity={op} className={der ? 'mi-x-der' : 'mi-x'} style={{ '--d': `${d}s` } as CSSProperties} />
  const fondo = (y: number, h = 9) => <rect x={10} y={y} width={76} height={h} rx={3} fill="rgba(255,255,255,.06)" />
  switch (id) {
    case 'poblacion': {
      const ws = [8, 15, 24, 32, 36, 34, 28, 20, 12]
      return <S>{ws.map((w, i) => <g key={i}>
        {barX(47 - w, 6 + i * 7.2, w, 4.8, '#60a5fa', i * .04, .72, true)}
        {barX(49, 6 + i * 7.2, w + (i < 3 ? 3 : 0), 4.8, c, i * .04, .88)}
      </g>)}</S>
    }
    case 'seguridad': return <S>
      <defs><linearGradient id="mi-rad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={c} stopOpacity="0" /><stop offset="1" stopColor={c} stopOpacity=".45" /></linearGradient></defs>
      {[29, 19, 9].map(r => <circle key={r} cx="48" cy="38" r={r} fill="none" stroke={c} strokeOpacity=".2" />)}
      <g className="mi-radar"><path d="M48 38 L48 9 A29 29 0 0 1 73 23 Z" fill="url(#mi-rad)" /><line x1="48" y1="38" x2="48" y2="9" stroke={c} strokeWidth="1.4" /></g>
      <circle cx="62" cy="27" r="2.2" fill={c} /><circle cx="35" cy="48" r="1.8" fill={c} fillOpacity=".7" /><circle cx="48" cy="38" r="2.2" fill="#fff" />
    </S>
    case 'igualdad': {
      const m = Math.max(n('igualdad', 'brecha'), n('igualdad', 'ue'), 1) * 1.25, es = (n('igualdad', 'brecha') / m) * 76
      return <S>{fondo(20, 10)}{barX(10, 20, es, 10, c, .1)}{fondo(46, 10)}{barX(10, 46, (n('igualdad', 'ue') / m) * 76, 10, '#64748b', .22)}
        <text x="10" y="15" className="mi-t">España</text><text x="10" y="41" className="mi-t">UE</text></S>
    }
    case 'economia': {
      const v = [par('economia', 'pib'), par('economia', 'ipc'), par('economia', 'paro')], m = Math.max(...v.map(Math.abs), 1) * 1.15
      return <S>{v.map((x, i) => <g key={i}>{fondo(14 + i * 19)}{barX(10, 14 + i * 19, (Math.abs(x) / m) * 76, 9, c, .08 + i * .1, 1 - i * .2)}</g>)}</S>
    }
    case 'vivienda': return <S>
      <line x1="8" y1="64" x2="88" y2="64" stroke="rgba(255,255,255,.1)" />
      {[[14, 22, .3], [38, 33, .5], [64, 46, .75]].map(([x, h, o], i) => <rect key={i} x={x} y={64 - h} width={16 + i * 2} height={h} rx="2" fill={c} fillOpacity={o} className="mi-y" style={{ '--d': `${.06 + i * .09}s` } as CSSProperties} />)}
      <path d="M14 36 L44 24 L82 10 M74 9 L83 10 L79 18" fill="none" stroke="#f8fafc" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mi-traza" />
    </S>
    case 'comercio': {
      const m = Math.max(n('comercio', 'exp'), n('comercio', 'imp'), 1)
      return <S>{barX(10, 20, (n('comercio', 'exp') / m) * 70, 11, c, .1)}{barX(10, 45, (n('comercio', 'imp') / m) * 70, 11, '#4f9cf9', .22, .85)}
        <text x="10" y="15" className="mi-t">vende</text><text x="10" y="40" className="mi-t">compra</text></S>
    }
    case 'hogares': {
      const a = lim(n('hogares', 'ahorro') / 100, 0, .5) * 78
      return <S>{barX(8, 31, 78 - a, 14, c, .1, .65)}{barX(86 - a, 31, a, 14, '#3df5b0', .25)}
        <text x="8" y="26" className="mi-t">gasta</text><text x="86" y="60" className="mi-t" textAnchor="end">ahorra</text></S>
    }
    case 'hoy': {
      const d = 'M6 40H16l3 -5l3 9l3 -7l3 4H34l3 -3l3 8l4 -30l4 52l4 -38l3 14l3 -8H62l3 3l3 -6l3 5H90'
      return <S><path d={d} fill="none" stroke={c} strokeWidth="1.5" strokeLinejoin="round" className="mi-ecg" pathLength={100} />
        <circle cx="48" cy="40" r="3" fill="none" stroke={c} strokeWidth="1" className="mi-latido" /></S>
    }
    case 'sanidad': {
      const u = ((R.sanidad?.ultimas as number[] | undefined) ?? []).slice(-12), m = n('sanidad', 'media') || 1, w = 84 / Math.max(1, u.length)
      const d = 'M6 46' + u.map((v, i) => { const x = 6 + i * w, h = lim(6 + (v / m - .85) * 110, 5, 34); return `H${x + w * .35}l${w * .12} 4l${w * .14} ${-h - 4}l${w * .16} ${h + 10}l${w * .1} -10H${x + w}` }).join('')
      return <S><path d={d} fill="none" stroke={c} strokeWidth="1.5" strokeLinejoin="round" className="mi-ecg" pathLength={100} /><circle cx="90" cy="46" r="2.6" fill="#fff" className="mi-latido" /></S>
    }
    case 'turismo': return <S>
      {['M10 14 Q 34 10, 48 40', 'M86 14 Q 62 12, 48 40', 'M82 66 Q 62 60, 48 40'].map((d, i) => <g key={i}>
        <path id={`mi-tu${i}`} d={d} fill="none" stroke={c} strokeOpacity=".35" strokeWidth="1.3" />
        <circle r="2.4" fill={c} className="mi-viaje" style={{ offsetPath: `path('${d}')`, animationDelay: `${i * .8}s` } as CSSProperties} />
      </g>)}
      <circle cx="48" cy="40" r="8" fill={c} fillOpacity=".16" /><circle cx="48" cy="40" r="3.8" fill={c} />
    </S>
    case 'cuentas': {
      const m = Math.max(n('cuentas', 'gasto'), n('cuentas', 'ingreso'), 1), hi = (n('cuentas', 'ingreso') / m) * 50, hg = (n('cuentas', 'gasto') / m) * 50
      return <S><line x1="12" y1="64" x2="84" y2="64" stroke="rgba(255,255,255,.12)" />
        <rect x="20" y={64 - hi} width="22" height={hi} rx="3" fill={c} fillOpacity=".78" className="mi-y" style={{ '--d': '.1s' } as CSSProperties} />
        <rect x="54" y={64 - hg} width="22" height={hg} rx="3" fill="#ff7b7b" fillOpacity=".72" className="mi-y" style={{ '--d': '.22s' } as CSSProperties} />
        <text x="31" y="74" className="mi-t" textAnchor="middle">ingresa</text><text x="65" y="74" className="mi-t" textAnchor="middle">gasta</text></S>
    }
    case 'impuestos': return <S><line x1="8" y1="64" x2="88" y2="64" stroke="rgba(255,255,255,.1)" />
      {[18, 26, 34, 42, 52].map((h, i) => <rect key={i} x={12 + i * 15} y={64 - h} width="10" height={h} rx="2" fill={c} fillOpacity={.38 + i * .14} className="mi-y" style={{ '--d': `${.06 + i * .07}s` } as CSSProperties} />)}</S>
    case 'subvenciones': {
      const ns = [[16, 18], [80, 18], [12, 42], [84, 42], [24, 64], [72, 64]]
      return <S>{ns.map(([x, y], i) => <line key={i} x1="48" y1="38" x2={x} y2={y} stroke={c} strokeOpacity=".22" />)}
        <circle cx="48" cy="38" r="5" fill="none" stroke={c} className="mi-onda" />
        {ns.map(([x, y], i) => <circle key={`p${i}`} cx={x} cy={y} r="3" fill={c} fillOpacity=".75" />)}<circle cx="48" cy="38" r="5" fill={c} /></S>
    }
    case 'agua': {
      const f = lim(n('agua', 'a') / (n('agua', 'c') || 1)), r = 27, L = 2 * Math.PI * r, wy = 60 - 44 * f
      return <S>
        <defs><clipPath id="mi-agua"><circle cx="48" cy="38" r="22" /></clipPath></defs>
        <circle cx="48" cy="38" r={r} fill="none" stroke={c} strokeOpacity=".16" strokeWidth="4.5" />
        <g clipPath="url(#mi-agua)"><g className="mi-ola"><path d={`M 0 ${wy} Q 12 ${wy - 4}, 24 ${wy} T 48 ${wy} T 72 ${wy} T 96 ${wy} T 120 ${wy} T 144 ${wy} L 144 72 L 0 72 Z`} fill={c} fillOpacity=".34" /></g></g>
        <circle cx="48" cy="38" r={r} fill="none" stroke={c} strokeWidth="4.5" strokeLinecap="round" transform="rotate(-90 48 38)" strokeDasharray={L} className="mi-anillo" style={{ '--len': L, '--off': L * (1 - f) } as CSSProperties} />
      </S>
    }
    case 'migraciones': {
      // Mini marea: llegadas hacia arriba, salidas hacia abajo, últimos doce años
      const up = (R.migraciones?.serieInm as number[] | undefined) ?? [], dn = (R.migraciones?.serieEmi as number[] | undefined) ?? []
      const mx = Math.max(1, ...up, ...dn), w = 80 / Math.max(1, up.length)
      return <S><line x1="6" y1="38" x2="90" y2="38" stroke={c} strokeOpacity=".4" />
        {up.map((v, i) => <rect key={'u' + i} x={8 + i * w} y={38 - (v / mx) * 30} width={w - 1.5} height={(v / mx) * 30} fill={c} className="mi-sube" style={{ animationDelay: `${i * 0.06}s` }} />)}
        {dn.map((v, i) => <rect key={'d' + i} x={8 + i * w} y={38} width={w - 1.5} height={(v / mx) * 30} fill="#ff9f6e" fillOpacity=".75" />)}</S>
    }
    case 'naturaleza': {
      // Un árbol por parque nacional, en el orden en que se declararon: cuanto más reciente, más brillante
      const as = ((R.naturaleza?.parquesAños as (number | null)[] | undefined) ?? []).filter((a): a is number => a != null)
      const a0 = Math.min(...as), a1 = Math.max(...as)
      return <S><line x1="6" y1="62" x2="90" y2="62" stroke={c} strokeOpacity=".35" />
        {as.map((a, i) => { const x = 8 + ((a - a0) / (a1 - a0 || 1)) * 80, y = 60 - (as.slice(0, i).filter(b => Math.abs(b - a) < 8).length) * 11
          return <path key={i} d={`M${x} ${y - 10} L${x + 5} ${y} H${x - 5} Z`} fill={c} fillOpacity={0.4 + (i / as.length) * 0.6} className="mi-sube" style={{ animationDelay: `${i * 0.07}s` }} /> })}</S>
    }
    case 'cultura': {
      // Los bienes Patrimonio de la Humanidad acumulados año a año, como una escalera de rombos
      const as = ((R.cultura?.unescoAños as (number | null)[] | undefined) ?? []).filter((a): a is number => a != null).sort((a, b) => a - b)
      const a0 = as[0] ?? 1984, a1 = as.at(-1) ?? 2025, n = as.length || 1
      return <S>{as.map((a, i) => { const x = 8 + ((a - a0) / (a1 - a0 || 1)) * 80, y = 64 - (i / n) * 54
        return <rect key={i} x={x - 1.6} y={y - 1.6} width={3.2} height={3.2} transform={`rotate(45 ${x} ${y})`} fill={c} className="mi-sube" style={{ animationDelay: `${i * 0.02}s` }} /> })}</S>
    }
    case 'visor': {
      // Radar: un barrido que gira sobre unos puntos
      const pts = [[30, 28], [62, 22], [48, 50], [72, 52], [26, 56], [56, 36]]
      return <S><circle cx={50} cy={40} r={30} fill="none" stroke={c} strokeOpacity={0.35} /><circle cx={50} cy={40} r={16} fill="none" stroke={c} strokeOpacity={0.25} />
        <path d="M50 40 L50 10 A30 30 0 0 1 76 25 Z" fill={c} fillOpacity={0.25} className="mi-radar" style={{ transformOrigin: '50px 40px' }} />
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.4} fill={c} className="mi-sube" style={{ animationDelay: `${i * 0.15}s` }} />)}</S>
    }
    case 'pesca': {
      // Olas: la serie de capturas como un mar que baja
      const se = (R.pesca?.serie as number[] | undefined) ?? [], mx = Math.max(1, ...se), mn = Math.min(...se, mx)
      const pts = se.map((v, i) => `${6 + i * 88 / Math.max(1, se.length - 1)},${62 - (v - mn) / Math.max(1, mx - mn) * 44}`).join(' ')
      return <S>{se.length > 1 && <><polyline points={pts} fill="none" stroke={c} strokeWidth={2} className="mi-sube" /><polygon points={`6,70 ${pts} 94,70`} fill={c} fillOpacity={0.15} /></>}</S>
    }
    case 'presupuestos': {
      // Un tique: renglones con el peso de las cinco políticas que más se llevan
      const t = (R.presupuestos?.top as [string, number][] | undefined) ?? [], mx = Math.max(1, ...t.map(x => x[1]))
      return <S><rect x={22} y={4} width={56} height={66} rx={2} fill={c} fillOpacity={0.12} stroke={c} strokeOpacity={0.5} />{t.map(([, v], i) => <rect key={i} x={28} y={12 + i * 11} width={Math.max(4, v / mx * 44)} height={4} rx={2} fill={c} className="mi-sube" style={{ animationDelay: `${i * 0.08}s` }} />)}</S>
    }
    case 'contratos': {
      // Lluvia: gotas que caen en columnas según el reparto por tipo de contrato
      const t = (R.contratos?.tipos as [string, number][] | undefined) ?? [], mx = Math.max(1, ...t.map(x => x[1]))
      return <S>{t.map(([, v], i) => Array.from({ length: Math.max(1, Math.round(v / mx * 6)) }, (_, j) => <circle key={`${i}-${j}`} cx={18 + i * 20} cy={62 - j * 9} r={3.2} fill={c} fillOpacity={1 - i * 0.18} className="mi-sube" style={{ animationDelay: `${(i * 6 + j) * 0.05}s` }} />))}</S>
    }
    case 'carreteras': {
      // Muertos en carretera año a año: columnas que bajan
      const se = (R.carreteras?.serie as number[] | undefined) ?? [], mx = Math.max(1, ...se), w = 84 / Math.max(1, se.length)
      return <S>{se.map((v, i) => <rect key={i} x={6 + i * w} y={64 - (v / mx) * 54} width={w - 1} height={(v / mx) * 54} rx={1} fill={c} fillOpacity={0.4 + (1 - i / se.length) * 0.6} className="mi-sube" style={{ animationDelay: `${i * 0.03}s` }} />)}</S>
    }
    case 'trenes': {
      // Viajeros de tren al año: una vía con traviesas que crecen
      const se = ((R.trenes?.serie as (number | null)[] | undefined) ?? []).filter((v): v is number => v != null), mx = Math.max(1, ...se), w = 84 / Math.max(1, se.length)
      return <S><line x1="6" y1="64" x2="90" y2="64" stroke={c} strokeOpacity=".5" />{se.map((v, i) => <rect key={i} x={6 + i * w} y={64 - (v / mx) * 52} width={w - 1.5} height={(v / mx) * 52} rx={1} fill={c} className="mi-sube" style={{ animationDelay: `${i * 0.04}s` }} />)}</S>
    }
    case 'deporte': {
      // Torres de medallas de los últimos Juegos de verano
      const se = (R.deporte?.serie as [number, number, number][] | undefined) ?? [], mx = Math.max(1, ...se.map(x => x[0] + x[1] + x[2])), w = 84 / Math.max(1, se.length)
      return <S>{se.map(([o, p, b], i) => { const h = (v: number) => (v / mx) * 54; return <g key={i} className="mi-sube" style={{ animationDelay: `${i * 0.05}s` }}><rect x={6 + i * w} y={64 - h(o)} width={w - 1.5} height={h(o)} fill="#f4c542" /><rect x={6 + i * w} y={64 - h(o + p)} width={w - 1.5} height={h(p)} fill="#c9d3dc" /><rect x={6 + i * w} y={64 - h(o + p + b)} width={w - 1.5} height={h(b)} fill="#cd7f4a" /></g> })}</S>
    }
    case 'montana': {
      // La silueta: las cuarenta cumbres más altas como dientes de sierra
      const pf = (R.montana?.perfil as number[] | undefined) ?? [], mx = Math.max(1, ...pf), w = 84 / Math.max(1, pf.length)
      const pts = pf.map((a, i) => `${6 + i * w + w / 2},${64 - ((a - 1800) / (mx - 1800)) * 52}`).join(' ')
      return <S><polyline points={`6,64 ${pts} 90,64`} fill={c} fillOpacity=".35" stroke={c} strokeWidth="1.2" className="mi-sube" /></S>
    }
    case 'aeropuertos': {
      // Pasajeros de todos los aeropuertos, año a año: la caída de 2020 y la vuelta
      const se = ((R.aeropuertos?.serie as number[] | undefined) ?? []), mx = Math.max(1, ...se), w = 80 / Math.max(1, se.length)
      return <S>{se.map((v, i) => <rect key={i} x={8 + i * w} y={62 - (v / mx) * 52} width={w - 1.2} height={(v / mx) * 52} rx={1} fill={c} className="mi-sube" style={{ animationDelay: `${i * 0.04}s` }} />)}</S>
    }
    case 'agricultura': {
      // Los seis grandes grupos de la producción agraria como barras tumbadas
      const g = (R.agricultura?.grupos as [string, number][] | undefined) ?? [], mx = Math.max(1, ...g.map(x => x[1]))
      return <S>{g.map(([, v], i) => <rect key={i} x={8} y={8 + i * 10} width={(v / mx) * 80} height={7} rx={2} fill={c} fillOpacity={1 - i * 0.12} className="mi-sube" style={{ animationDelay: `${i * 0.08}s` }} />)}</S>
    }
    case 'clima': {
      // Rayas del calentamiento de los últimos sesenta años
      const v = (R.clima?.rayas as (number | null)[] | undefined) ?? [], w = 84 / Math.max(1, v.length)
      const col = (x: number) => { const f = Math.max(-1, Math.min(1, x / 2)); return f >= 0 ? `rgba(239,59,44,${0.25 + f * 0.75})` : `rgba(63,143,197,${0.25 - f * 0.75})` }
      return <S>{v.map((x, i) => x == null ? null : <rect key={i} x={6 + i * w} y={8} width={w + 0.3} height={56} fill={col(x)} className="mi-sube" style={{ animationDelay: `${i * 0.015}s` }} />)}</S>
    }
    case 'sociedad': {
      // Una línea de edad con los tres hitos: irse de casa, casarse y el primer hijo
      const h = (R.sociedad?.hitos as Record<string, number | null> | undefined) ?? {}
      const x = (a: number) => 8 + (a - 24) / 12 * 80, cs = ['#ff9ecf', '#ffd166', '#7cc8ff']
      return <S><line x1="8" y1="40" x2="88" y2="40" stroke={c} strokeOpacity=".4" />
        {(['casa', 'boda', 'hijo'] as const).map((k, i) => h[k] != null ? <circle key={k} cx={x(h[k]!)} cy={40} r={5} fill={cs[i]} className="mi-sube" style={{ animationDelay: `${i * 0.15}s` }} /> : null)}</S>
    }
    case 'derechos': {
      // Escalera: pobreza sin prestaciones, con pensiones y con todas
      const r = R.derechos ?? {}, v = [Number(r.sin ?? 0), Number(r.con ?? 0)], mx = Math.max(1, ...v)
      return <S>{v.map((x, i) => <rect key={i} x={20 + i * 34} y={62 - (x / mx) * 50} width={24} height={(x / mx) * 50} rx={2} fill={c} fillOpacity={i ? 1 : 0.45} className="mi-sube" style={{ animationDelay: `${i * 0.2}s` }} />)}</S>
    }
    case 'educacion': {
      // El abandono temprano cayendo: columnas cada vez más bajas hacia la raya del 9 %
      const se = ((R.educacion?.serie as (number | null)[] | undefined) ?? []).filter((v): v is number => v != null)
      const mx = Math.max(32, ...se), w = 80 / Math.max(1, se.length), y = (v: number) => 62 - (v / mx) * 54
      return <S><line x1="6" y1={y(9)} x2="90" y2={y(9)} stroke="#ffd166" strokeDasharray="3 3" strokeOpacity=".8" />
        {se.map((v, i) => <rect key={i} x={8 + i * w} y={y(v)} width={w - 1.2} height={62 - y(v)} fill={c} fillOpacity={0.45 + (i / se.length) * 0.55} className="mi-sube" style={{ animationDelay: `${i * 0.04}s` }} />)}</S>
    }
    case 'digital': {
      // Seis columnas de casillas, una por edad: tantas encendidas como por ciento usa internet
      const ed = Object.values((R.digital?.edad as Record<string, number | null> | undefined) ?? {})
      return <S>{ed.map((v, g) => Array.from({ length: 10 }, (_, k) => <rect key={g + '-' + k} x={10 + g * 13} y={60 - k * 5.6} width={9} height={4.2} rx={1} fill={c} fillOpacity={k < Math.round((v ?? 0) / 10) ? 1 : 0.12} className="mi-sube" style={{ animationDelay: `${(g * 10 + k) * 0.012}s` }} />))}</S>
    }
    case 'ciencia': {
      // La regla del I+D: la serie de España como cuentas que suben hacia la raya del 3 %
      const se = ((R.ciencia?.serie as (number | null)[] | undefined) ?? []).filter((v): v is number => v != null)
      const y = (v: number) => 62 - (v / 3.2) * 54, w = 80 / Math.max(1, se.length)
      return <S><line x1="6" y1={y(3)} x2="90" y2={y(3)} stroke="#ffd166" strokeDasharray="3 3" strokeOpacity=".8" />
        {se.map((v, i) => <circle key={i} cx={8 + i * w + w / 2} cy={y(v)} r={2.4} fill={c} className="mi-sube" style={{ animationDelay: `${i * 0.05}s` }} />)}</S>
    }
    case 'empresas': {
      // Latido de dos años: creadas hacia arriba, disueltas hacia abajo
      const se = (R.empresas?.serie as [number, number | null][] | undefined) ?? []
      const mx = Math.max(1, ...se.map(x => x[0])), w = 80 / Math.max(1, se.length)
      return <S><line x1="6" y1="48" x2="90" y2="48" stroke={c} strokeOpacity=".4" />
        {se.map(([a, b], i) => <g key={i}><rect x={8 + i * w} y={48 - (a / mx) * 40} width={w - 1} height={(a / mx) * 40} fill="#7ee0b5" className="mi-sube" style={{ animationDelay: `${i * 0.04}s` }} /><rect x={8 + i * w} y={48} width={w - 1} height={((b ?? 0) / mx) * 40} fill="#ff9f6e" fillOpacity=".8" /></g>)}</S>
    }
    case 'elecciones': {
      // Mini hemiciclo: 70 puntos en cuatro filas, cada uno cinco escaños, con el color de cada partido
      const ps = (R.elecciones?.partidos as { id: string; e: number; c: string | null }[] | undefined) ?? []
      const filas = [[38, 24], [31, 19], [24, 15], [17, 12]] as const, pts: [number, number, number][] = []
      filas.forEach(([r, k]) => { for (let j = 0; j < k; j++) { const a = Math.PI - Math.PI * j / (k - 1); pts.push([48 + r * Math.cos(a), 62 - r * Math.sin(a), a]) } })
      pts.sort((p, q) => q[2] - p[2])
      const dueño: (string | null)[] = []; ps.forEach(p => { for (let k = 0; k < Math.round(p.e / 5); k++) dueño.push(p.c) })
      return <S>{pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2} fill={dueño[i] ?? 'rgba(255,255,255,.15)'} />)}</S>
    }
    case 'historia': {
      // Los ocho periodos en escala logarítmica, con altura según los yacimientos de cada uno
      const cu = ((R.historia?.cuenta as number[] | undefined) ?? []), mx = Math.max(1, ...cu)
      const x = (h: number) => 8 + ((Math.log10(1.6e6) - Math.log10(h)) / (Math.log10(1.6e6) - Math.log10(2.1e3))) * 80
      const lim8 = [1.4e6, 3e5, 4.2e4, 1.17e4, 7.6e3, 5.2e3, 4.2e3, 2.8e3, 2.243e3]
      return <S><line x1="6" y1="62" x2="90" y2="62" stroke={c} strokeOpacity=".35" />
        {lim8.slice(0, -1).map((h, i) => { const a = x(h), b = x(lim8[i + 1]), alto = 4 + Math.sqrt((cu[i] ?? 0) / mx) * 44
          return <rect key={i} x={a + 0.6} y={62 - alto} width={Math.max(1.2, b - a - 1.2)} height={alto} fill={c} fillOpacity={0.25 + (i / 8) * 0.6} className="mi-sube" style={{ animationDelay: `${i * 0.12}s` }} /> })}</S>
    }
    case 'aire': {
      const baja = n('aire', 'vs1990') < 0
      return <S><line x1="10" y1="24" x2="86" y2="24" stroke={c} strokeDasharray="3 3" strokeOpacity=".55" />
        {[[24, 54, 0], [44, 48, .9], [62, 56, 1.7]].map(([x, y, d], i) => <circle key={i} cx={x} cy={y} r="2.6" fill={c} fillOpacity=".6" className="mi-sube" style={{ animationDelay: `${d}s` }} />)}
        <path d={baja ? 'M78 24 V44 M73 39 L78 44 L83 39' : 'M78 44 V24 M73 29 L78 24 L83 29'} fill="none" stroke="#3df5b0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></S>
    }
    case 'energia': {
      const f = lim(n('energia', 'ren') / 100), r = 25, L = 2 * Math.PI * r
      return <S><circle cx="48" cy="38" r={r} fill="none" stroke={c} strokeOpacity=".16" strokeWidth="5.5" />
        <circle cx="48" cy="38" r={r} fill="none" stroke={c} strokeWidth="5.5" strokeLinecap="round" transform="rotate(-90 48 38)" strokeDasharray={L} className="mi-anillo" style={{ '--len': L, '--off': L * (1 - f) } as CSSProperties} />
        <path d="M50 28 L42 40 H48 L46 49 L54 37 H48 Z" fill={c} /></S>
    }
    case 'gasolineras': return <S>{Array.from({ length: 20 }, (_, i) => { const x = 14 + (i % 5) * 16, y = 14 + Math.floor(i / 5) * 15, bar = i === 3 || i === 11, car = i === 6 || i === 18
      return <circle key={i} cx={x} cy={y} r={bar ? 3.8 : 2.8} fill={bar ? '#3df5b0' : car ? c : '#64748b'} fillOpacity={bar ? 1 : car ? .85 : .42} className={bar ? 'mi-latido' : ''} /> })}</S>
    case 'coches': {
      const f = lim(n('coches', 'enchufables') / 100)
      return <S><rect x="10" y="23" width="68" height="30" rx="5" fill="none" stroke={c} strokeOpacity=".45" strokeWidth="1.8" />
        <rect x="79" y="31" width="5" height="14" rx="1.5" fill={c} fillOpacity=".5" />{barX(14, 27, 60 * f, 22, c, .15)}</S>
    }
    default: return <S><path d="M6 60 L20 52 L32 56 L46 40 L60 44 L74 28 L90 20" fill="none" stroke={c} strokeWidth="2" className="mi-traza" /></S>
  }
}
