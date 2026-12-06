import { Maximize2, Radio } from 'lucide-react'

/** Botón grande para abrir el mapa en directo a pantalla completa con la capa de este tema encendida. */
export function BotonVisor({ capa, texto }: { capa: 'trenes' | 'cercanias' | 'carreteras' | 'aviones'; texto: string }) {
  return (
    <a className="boton-visor" href={`../visor/index.html#${capa}`}>
      <Radio size={18} aria-hidden /><span><b>{texto}</b><small>Mapa en directo a pantalla completa</small></span><Maximize2 size={16} aria-hidden />
    </a>
  )
}
