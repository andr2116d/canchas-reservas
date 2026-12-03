import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { EstadoDeLaConexion } from "@/compartido/disponibilidad/avisos-de-cambios";
import { EstadoEnVivo } from "@/compartido/disponibilidad/estado-en-vivo";
import type { MapaDelDia } from "../../servicios/disponibilidad";
import { libresDelTipo } from "../../utilidades/turnos-por-hora";
import { SelectorDeFecha } from "../selector-de-fecha";

interface ControlesDeLaEleccionProps {
  mapa: MapaDelDia;
  tipo?: TipoDeCancha;
  conexion: EstadoDeLaConexion;
  cargando: boolean;
  /** Undefined cuando ninguna cancha es techada: entonces no se ofrece el filtro. */
  soloTechadas?: boolean;
  alElegirTipo: (tipo: TipoDeCancha) => void;
  alElegirFecha: (fecha: string) => void;
  alCambiarTechadas: () => void;
}

/** El tipo de cancha, el día y, si hay canchas techadas, el filtro; con el estado en vivo al costado. */
export function ControlesDeLaEleccion(props: ControlesDeLaEleccionProps) {
  const { mapa, tipo, conexion, cargando, soloTechadas } = props;
  return (
    <div className="vidrio-claro flex flex-wrap items-center gap-x-5 gap-y-3 rounded-3xl p-2.5">
      {mapa.tipos.length > 1 && (
        <div role="group" aria-label="Tipo de cancha" className="flex gap-1 rounded-full bg-[#e3e9dd] p-1">
          {mapa.tipos.map((t) => (
            <button key={t.tipo} type="button" aria-pressed={t.tipo === tipo} onClick={() => props.alElegirTipo(t.tipo)} className="selector-de-tipo">
              {NOMBRE_DEL_TIPO[t.tipo]} <span className="font-semibold opacity-75">· {libresDelTipo(t)} libres</span>
            </button>
          ))}
        </div>
      )}
      <SelectorDeFecha fecha={mapa.fecha} hoy={mapa.hoy} ultimaFecha={mapa.ultimaFecha} alElegir={props.alElegirFecha} />
      <div className="flex items-center gap-2 sm:ml-auto">
        {soloTechadas !== undefined && (
          <button type="button" aria-pressed={soloTechadas} onClick={props.alCambiarTechadas} className="filtro-de-eleccion">Solo techadas</button>
        )}
        <EstadoEnVivo conexion={conexion} cargando={cargando} />
      </div>
    </div>
  );
}
