import { RetornoAPortada } from "@/compartido/sitio/retorno-a-portada";
import { FondoDeCancha } from "@/compartido/ui/fondo-de-cancha";
import { TransicionDeAcceso } from "@/compartido/ui/transicion-de-acceso";
import { FichaJugador } from "./ficha-jugador";

/**
 * El costado del registro: la marca arriba (lleva a la página principal) y, al centro, la ficha que
 * se llena mientras se escribe. En pantallas anchas ocupa el alto de la pantalla sin moverse.
 */
export function PanelDeLaFicha() {
  return (
    <aside className="relative isolate flex flex-col overflow-hidden bg-cancha px-4 py-3 text-papel sm:px-8 lg:sticky lg:top-0 lg:h-dvh lg:gap-6 lg:px-10 lg:py-10">
      <FondoDeCancha encuadre="registro" />
      <TransicionDeAcceso parte="panel">
        <RetornoAPortada />
      </TransicionDeAcceso>
      <div className="hidden flex-1 flex-col justify-center gap-8 lg:flex">
        <div className="max-w-sm lg:mx-auto lg:-mt-10 lg:text-center">
          <p className="font-titular text-5xl leading-[0.9] font-black text-capitan lg:text-6xl">Te fichamos.</p>
          <p className="mt-3 hidden text-base leading-snug text-papel/80 sm:block">
            Reserva fútbol 5 y 7 en un minuto, paga en partes con tu equipo y sigue tus partidos.
          </p>
        </div>
        <TransicionDeAcceso parte="ficha">
          <div className="hidden justify-center sm:flex">
            <FichaJugador tamano="grande" />
          </div>
        </TransicionDeAcceso>
      </div>
    </aside>
  );
}
