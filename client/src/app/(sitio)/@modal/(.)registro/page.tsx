import { Suspense } from "react";
import { dominioCorporativo } from "@/compartido/formulario/dominio-corporativo";
import { RedirigirSiHaySesion } from "@/compartido/sesion/redirigir-si-hay-sesion";
import { VentanaDeRuta } from "@/compartido/ui/ventana-de-ruta";
import { TurnoQueTeEspera } from "@/features/disponibilidad/componentes/turno-que-te-espera";
import { RegistroEnVentana } from "@/features/registro/componentes/registro-en-ventana";

/** Desde el sitio, crear la cuenta se abre encima de la página; al entrar directo, es su página completa. */
export default function RegistroSobreLaPagina({ searchParams }: PageProps<"/registro">) {
  return (
    <VentanaDeRuta etiqueta="Crea tu cuenta de jugador">
      <Suspense fallback={null}>
        <RedirigirSiHaySesion parametros={searchParams} />
      </Suspense>
      <RegistroEnVentana dominioCorporativo={dominioCorporativo()} lateral={<TurnoQueTeEspera sinTurno={<p className="font-titular text-5xl leading-[0.9] font-black text-papel">Te fichamos.</p>} />} />
    </VentanaDeRuta>
  );
}
