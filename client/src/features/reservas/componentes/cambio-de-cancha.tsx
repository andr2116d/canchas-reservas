import { TARJETA } from "@/compartido/ui/estilos";
import type { MiReserva } from "../servicios/reservas";
import { momentoDelLocal } from "../utilidades/textos-de-la-reserva";

/** Si recepción la pasó a otra cancha por una falla del local: de cuál, desde cuándo y por qué. */
export function CambioDeCancha({ reubicacion, cancha }: { reubicacion: NonNullable<MiReserva["reubicacion"]>; cancha: string }) {
  return (
    <section aria-labelledby="titulo-cambio-de-cancha" className={`${TARJETA} flex flex-col gap-3`}>
      <h2 id="titulo-cambio-de-cancha" className="font-titular text-3xl font-black text-cancha">Cambiamos tu cancha</h2>
      <p>
        Por una falla del local, tu reserva pasó de <strong>{reubicacion.canchaAnterior}</strong> a <strong>{cancha}</strong> el {momentoDelLocal(reubicacion.reubicadaEn)}. Tu horario, tu precio y lo que pagaste siguen igual.
      </p>
      <p>
        <span className="font-bold">Motivo:</span> {reubicacion.motivo}
      </p>
    </section>
  );
}
