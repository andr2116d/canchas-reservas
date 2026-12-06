"use client";

import { useMiReservaEnVivo } from "../hooks/use-mis-reservas";
import type { MiReserva } from "../servicios/reservas";
import { ReservaSeparada } from "./reserva-separada";

/** El detalle de una reserva propia, que se actualiza solo cuando cambia (un pago, el check-in). */
export function MiReservaEnVivo({ inicial, direccion }: { inicial: MiReserva; direccion: string | null }) {
  const { reserva } = useMiReservaEnVivo(inicial);
  return <ReservaSeparada reserva={reserva} direccion={direccion} />;
}
