import type { ClubPublico } from "@/compartido/club/servicios/club";
import { MarcadorDePrecios } from "./marcador-de-precios";

/** El marcador de precios que se toca, con la cuenta por persona al lado; sin tarifas, no inventa precios. */
export function PreciosDelClub({ tarifas, horario }: Pick<ClubPublico, "tarifas" | "horario">) {
  if (tarifas.length === 0) return <p className="text-grava">Pronto publicaremos nuestros precios.</p>;
  return <MarcadorDePrecios tarifas={tarifas} horario={horario} />;
}
