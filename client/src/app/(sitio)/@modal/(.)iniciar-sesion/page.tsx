import { Suspense } from "react";
import { RedirigirSiHaySesion } from "@/compartido/sesion/redirigir-si-hay-sesion";
import { VentanaDeRuta } from "@/compartido/ui/ventana-de-ruta";
import { IngresoEnVentana } from "@/features/acceso/componentes/ingreso-en-ventana";
import { TurnoQueTeEspera } from "@/features/disponibilidad/componentes/turno-que-te-espera";

/** Desde el sitio, iniciar sesión se abre encima de la página; al entrar directo, es su página completa. */
export default function IngresoSobreLaPagina({ searchParams }: PageProps<"/iniciar-sesion">) {
  return (
    <VentanaDeRuta etiqueta="Inicia sesión">
      <Suspense fallback={null}>
        <RedirigirSiHaySesion parametros={searchParams} />
      </Suspense>
      <IngresoEnVentana lateral={<TurnoQueTeEspera sinTurno={<p className="font-titular text-5xl leading-[0.9] font-black text-papel">Nos vemos en la cancha.</p>} />} />
    </VentanaDeRuta>
  );
}
