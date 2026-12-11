import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { EstadoDeLaConexion } from "@/compartido/disponibilidad/avisos-de-cambios";
import { EstadoEnVivo } from "@/compartido/disponibilidad/estado-en-vivo";
import type { MapaDelDia } from "../../servicios/disponibilidad";
import { SelectorDeFecha } from "../selector-de-fecha";
import { SelectorDeTurnos } from "./selector-de-turnos";

interface ControlesDeLaEleccionProps {
  mapa: MapaDelDia;
  tipo?: TipoDeCancha;
  turnos: number;
  topeDeTurnos: number;
  duracionHoras?: number;
  conexion: EstadoDeLaConexion;
  cargando: boolean;
  alElegirTipo: (tipo: TipoDeCancha) => void;
  alElegirFecha: (fecha: string) => void;
  alElegirTurnos: (turnos: number) => void;
}

const canchasEnPalabras = (cantidad: number) => (cantidad === 1 ? "1 cancha" : `${cantidad} canchas`);

/** El tamaño de cancha, el día y cuántos turnos seguidos jugar, con el estado en vivo al costado. */
export function ControlesDeLaEleccion(props: ControlesDeLaEleccionProps) {
  const { mapa, tipo, turnos, topeDeTurnos, duracionHoras, conexion, cargando } = props;
  return (
    <div className="controles-de-la-eleccion">
      {mapa.tipos.length > 1 && (
        <div className="controles-de-la-eleccion__campo">
          <span aria-hidden="true">Tipo de cancha</span>
          <div role="group" aria-label="Tamaño de cancha" className="controles-de-la-eleccion__tamanos">
            {mapa.tipos.map((t) => (
              <button key={t.tipo} type="button" aria-pressed={t.tipo === tipo} aria-label={`${NOMBRE_DEL_TIPO[t.tipo]}, ${canchasEnPalabras(t.canchas.length)}`} onClick={() => props.alElegirTipo(t.tipo)} className="controles-de-la-eleccion__tamano">
                {NOMBRE_DEL_TIPO[t.tipo]}
                <span>{canchasEnPalabras(t.canchas.length)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="controles-de-la-eleccion__campo controles-de-la-eleccion__fecha">
        <span aria-hidden="true">Fecha</span>
        <SelectorDeFecha fecha={mapa.fecha} hoy={mapa.hoy} ultimaFecha={mapa.ultimaFecha} alElegir={props.alElegirFecha} />
      </div>
      {topeDeTurnos > 1 && (
        <div className="controles-de-la-eleccion__campo">
          <span aria-hidden="true">Duración</span>
          <SelectorDeTurnos valor={turnos} tope={topeDeTurnos} duracionHoras={duracionHoras} alElegir={props.alElegirTurnos} />
        </div>
      )}
      <div className="controles-de-la-eleccion__vivo">
        <EstadoEnVivo conexion={conexion} cargando={cargando} />
      </div>
    </div>
  );
}
