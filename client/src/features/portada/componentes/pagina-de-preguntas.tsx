import type { ClubPublico } from "@/compartido/club/servicios/club";
import { ComoReservar } from "./como-reservar";
import { PreguntasFrecuentes } from "./preguntas-frecuentes";

/** Los pasos para reservar en una tarjeta y, al lado, lo que se suele preguntar. */
export function PaginaDePreguntas({ club }: { club: Pick<ClubPublico, "cancelacion" | "adicionales"> }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section aria-labelledby="como-reservar-titulo" className="tarjeta-del-sitio flex flex-col gap-6">
        <h2 id="como-reservar-titulo" className="font-titular text-3xl leading-none font-black text-tinta">Cómo reservar</h2>
        <ComoReservar />
      </section>
      <PreguntasFrecuentes cancelacion={club.cancelacion} adicionales={club.adicionales} />
    </div>
  );
}
