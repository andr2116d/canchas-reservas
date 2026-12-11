import { Suspense } from "react";
import { dominioCorporativo } from "@/compartido/formulario/dominio-corporativo";
import { RedirigirSiHaySesionDesdeLaVentana } from "@/compartido/sesion/redirigir-si-hay-sesion";
import { VentanaDeAcceso } from "@/compartido/sesion/ventana-de-acceso";
import { IngresoEnVentana } from "@/features/acceso/componentes/ingreso-en-ventana";
import { TurnoQueTeEspera } from "@/features/disponibilidad/componentes/turno-que-te-espera";
import { RegistroEnVentana } from "@/features/registro/componentes/registro-en-ventana";

const LEMA = "font-titular text-5xl leading-[0.9] font-black text-papel";

/**
 * Ingresar o crear la cuenta encima de la página del sitio; la dirección dice cuál de las dos se ve.
 * No lee la búsqueda de la dirección: ver `RedirigirSiHaySesionDesdeLaVentana`.
 */
export function AccesoSobreLaPagina() {
  return (
    <VentanaDeAcceso
      ingreso={<IngresoEnVentana lateral={<TurnoQueTeEspera sinTurno={<p className={LEMA}>Nos vemos en la cancha.</p>} />} />}
      registro={<RegistroEnVentana dominioCorporativo={dominioCorporativo()} lateral={<TurnoQueTeEspera sinTurno={<p className={LEMA}>Te fichamos.</p>} />} />}
    >
      <Suspense fallback={null}>
        <RedirigirSiHaySesionDesdeLaVentana />
      </Suspense>
    </VentanaDeAcceso>
  );
}
