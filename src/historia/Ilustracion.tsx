import type { PeriodoId } from './periodos'

/**
 * Una ilustración de línea fina por periodo, dibujada a mano en SVG con el color del tema: objetos genéricos de cada
 * época (no copias de piezas o pinturas concretas). Al cambiar de periodo los trazos se dibujan solos (CSS, `.il-trazo`),
 * salvo con movimiento reducido.
 */
const D: Record<PeriodoId, { t: string; d: string[]; p?: [number, number][] }> = {
  // Bifaz achelense: lágrima con facetas de talla
  pinf: { t: 'Un bifaz de piedra tallado por las dos caras', d: [
    'M100 18 C126 40 140 86 138 124 C136 158 120 180 100 182 C80 180 64 158 62 124 C60 86 74 40 100 18 Z',
    'M100 18 C96 50 92 80 96 112 C99 140 98 162 100 182',
    'M78 62 C88 70 92 82 95 96', 'M122 62 C112 72 106 84 104 98', 'M66 112 C78 112 88 118 96 128', 'M134 112 C122 114 112 120 104 130',
    'M70 150 C80 148 90 152 98 160', 'M130 150 C120 150 110 154 102 162',
  ] },
  // Punta levallois y un hogar
  pmed: { t: 'Una punta de piedra levallois junto a un hogar', d: [
    'M64 30 L94 96 L82 132 L46 132 L34 96 Z', 'M64 30 L62 90 L64 132', 'M44 104 L62 92 L84 104',
    'M120 168 C114 150 124 140 128 126 C132 140 142 146 140 162', 'M134 168 C132 156 138 150 142 140 C148 152 152 158 148 168',
    'M106 176 L170 168', 'M108 168 L168 178', 'M100 184 H176',
  ] },
  // Mano en negativo y aguja de hueso
  psup: { t: 'Una mano en negativo, como las de las cuevas, y una aguja de hueso', d: [
    'M76 168 C70 140 66 120 60 98 C58 90 66 86 70 94 L82 124', 'M82 124 L76 72 C75 64 84 62 86 70 L94 118', 'M94 118 L94 58 C94 50 104 50 104 58 L106 118',
    'M106 118 L114 66 C116 58 125 60 124 68 L118 122', 'M118 122 L136 100 C142 94 149 100 144 108 L126 146 C120 160 114 168 110 176',
    'M76 168 C88 178 100 180 110 176',
    'M160 40 L176 172', 'M157 44 C158 36 164 34 166 40',
  ], p: [[50, 70], [56, 140], [150, 82], [140, 170], [66, 186], [88, 52], [130, 46], [44, 108], [156, 120], [100, 194]] },
  // Arco con flecha y microlitos
  meso: { t: 'Un arco con su flecha y puntas de sílex diminutas', d: [
    'M60 24 C120 60 120 140 60 176', 'M60 24 L60 176',
    'M40 100 L168 100', 'M168 100 L156 92 M168 100 L156 108', 'M44 100 L36 92 M44 100 L36 108 M52 100 L44 92 M52 100 L44 108',
    'M140 140 L156 140 L148 128 Z', 'M150 160 L170 160 L160 150 Z', 'M128 162 L140 170 L132 152 Z',
  ] },
  // Vasija con decoración de concha y espiga de cereal
  neo: { t: 'Una vasija decorada con el borde de una concha y una espiga de cereal', d: [
    'M54 70 C50 110 54 150 70 170 C80 182 110 182 120 170 C136 150 140 110 136 70', 'M50 70 H140', 'M54 62 C70 56 120 56 136 62',
    'M60 92 L66 98 L72 92 L78 98 L84 92 L90 98 L96 92 L102 98 L108 92 L114 98 L120 92 L126 98 L132 92',
    'M62 116 L68 122 L74 116 L80 122 L86 116 L92 122 L98 116 L104 122 L110 116 L116 122 L122 116 L128 122',
    'M166 188 C164 140 164 90 168 40',
    'M168 54 C158 50 154 44 154 38 M168 54 C178 50 182 44 182 38', 'M167 76 C157 72 153 66 153 60 M167 76 C177 72 181 66 181 60',
    'M166 98 C156 94 152 88 152 82 M166 98 C176 94 180 88 180 82', 'M166 120 C156 116 152 110 152 104 M166 120 C176 116 180 110 180 104',
  ] },
  // Dolmen y vaso campaniforme
  cobre: { t: 'Un dolmen de grandes losas y un vaso campaniforme', d: [
    'M28 160 L40 92 L60 92 L66 160', 'M106 160 L104 94 L124 92 L132 160', 'M22 92 C40 76 110 70 138 86 L140 96 C110 86 50 88 24 100 Z',
    'M14 162 H150', 'M70 160 C74 140 84 128 86 112 C88 128 98 140 102 160',
    'M156 104 C150 124 152 140 162 156 C166 164 162 172 158 176 H190 C186 172 182 164 186 156 C196 140 198 124 192 104 Z',
    'M154 118 H194', 'M156 132 H192', 'M160 146 H188',
  ] },
  // Torre talayótica y alabarda
  bronce: { t: 'Una torre de piedra talayótica y una alabarda de metal', d: [
    'M30 170 L40 74 C60 64 104 64 124 74 L134 170 Z', 'M14 172 H150',
    'M38 96 C58 90 106 90 126 96', 'M36 118 C58 112 106 112 128 118', 'M34 142 C58 136 106 136 130 142',
    'M62 74 V96 M98 74 V96 M50 96 V118 M82 96 V118 M114 96 V118 M64 118 V142 M100 118 V142 M48 142 V170 M84 142 V170 M118 142 V170',
    'M174 30 L174 188', 'M174 48 L150 58 C140 70 140 92 152 104 L174 92',
  ] },
  // Castro con casas redondas y falcata
  hierro: { t: 'Un castro con casas redondas tras la muralla y una falcata', d: [
    'M20 160 C24 110 60 82 100 82 C140 82 168 110 172 160', 'M14 164 H178',
    'M48 160 V134 C48 122 74 122 74 134 V160', 'M44 136 L61 112 L78 136',
    'M88 160 V128 C88 114 118 114 118 128 V160', 'M84 130 L103 102 L122 130',
    'M128 160 V140 C128 130 150 130 150 140 V160', 'M124 142 L139 120 L154 142',
    'M30 28 C60 22 96 30 132 52 C144 60 146 72 138 76 C120 64 84 50 46 46 L40 52 L28 40 Z', 'M28 40 L16 32 M22 46 L12 40',
  ] },
}

export function Ilustracion({ id, color }: { id: PeriodoId; color: string }) {
  const il = D[id]
  return (
    <svg key={id} className="ilustracion" viewBox="0 0 200 200" role="img" aria-label={il.t} style={{ color }}>
      <title>{il.t}</title>
      {il.d.map((d, i) => <path key={i} d={d} pathLength={1} className="il-trazo" style={{ animationDelay: `${i * 0.11}s` }} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />)}
      {il.p?.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.4} fill="currentColor" className="il-punto" style={{ animationDelay: `${0.6 + i * 0.05}s` }} />)}
    </svg>
  )
}
