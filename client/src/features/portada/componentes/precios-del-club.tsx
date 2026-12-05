import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { JUGADORES, precioPorPersona } from "@/compartido/club/utilidades/precio-por-persona";
import { MarcadorDePrecios } from "./marcador-de-precios";

/** Lo que conviene saber del precio: cuánto pone cada uno, con cuánto se separa y el cobro en proporción si aplica. */
export function NotasDePrecios({ tarifas, adelanto }: Pick<ClubPublico, "tarifas" | "adelanto">) {
  const ejemplo = tarifas[0];
  return (
    <ul className="flex flex-col gap-3 text-lg text-grava">
      <li>Entre {JUGADORES[ejemplo.tipo]}, un turno de {NOMBRE_DEL_TIPO[ejemplo.tipo].toLowerCase()} de noche sale a <strong className="text-tinta tabular-nums">S/ {precioPorPersona(ejemplo.precioNoche, ejemplo.tipo)}</strong> por persona.</li>
      {adelanto && <li>Lo separas con el <strong className="text-tinta">{adelanto} % de adelanto</strong> o pagas el total. El resto, en el local.</li>}
      {tarifas.some((t) => t.cruzaLaNoche) && <li>Un turno que empieza de día y termina de noche se cobra en proporción a cada franja.</li>}
    </ul>
  );
}

/** El marcador de precios con lo que conviene saber al lado; sin tarifas, no inventa precios. */
export function PreciosDelClub({ tarifas, horario, adelanto }: Pick<ClubPublico, "tarifas" | "horario" | "adelanto">) {
  if (tarifas.length === 0) return <p className="text-grava">Pronto publicaremos nuestros precios.</p>;
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]">
      <NotasDePrecios tarifas={tarifas} adelanto={adelanto} />
      <MarcadorDePrecios tarifas={tarifas} horario={horario} />
    </div>
  );
}
