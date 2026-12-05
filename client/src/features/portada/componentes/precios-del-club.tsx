import type { ClubPublico } from "@/compartido/club/servicios/club";
import { MarcadorDePrecios } from "./marcador-de-precios";

/** Lo que conviene saber al pagar: con cuánto se separa y el cobro en proporción, si algún turno cruza a la noche. */
export function NotasDePrecios({ tarifas, adelanto }: Pick<ClubPublico, "tarifas" | "adelanto">) {
  const cruza = tarifas.some((t) => t.cruzaLaNoche);
  if (!adelanto && !cruza) return null;
  return (
    <ul className="flex flex-col gap-3 text-lg text-grava">
      {adelanto && <li>Lo separas con el <strong className="text-tinta">{adelanto} % de adelanto</strong> o pagas el total. El resto, en el local.</li>}
      {cruza && <li>Un turno que empieza de día y termina de noche se cobra en proporción a cada franja.</li>}
    </ul>
  );
}

/** El marcador de precios que se toca, con la cuenta por persona al lado; sin tarifas, no inventa precios. */
export function PreciosDelClub({ tarifas, horario }: Pick<ClubPublico, "tarifas" | "horario">) {
  if (tarifas.length === 0) return <p className="text-grava">Pronto publicaremos nuestros precios.</p>;
  return <MarcadorDePrecios tarifas={tarifas} horario={horario} />;
}
