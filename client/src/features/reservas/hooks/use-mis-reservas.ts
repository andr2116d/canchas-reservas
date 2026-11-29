"use client";

import { useCallback } from "react";
import { useConsultaEnVivo } from "@/compartido/disponibilidad/use-consulta-en-vivo";
import { consultarMiReservaEnVivo, consultarMisReservas, escucharMisReservas } from "../servicios/mis-reservas.api";
import type { MiReserva } from "../servicios/reservas";

/**
 * Las reservas de la persona con la página del historial elegida. Se actualiza sola cuando
 * cambia una de sus reservas (lo avisa su canal) y cuando vence una o termina un turno.
 */
export function useMisReservas(pagina: number) {
  const pedir = useCallback((senal: AbortSignal) => consultarMisReservas(pagina, senal), [pagina]);
  const { valor: misReservas, cargando, error } = useConsultaEnVivo(pedir, escucharMisReservas);
  return { misReservas, cargando, error };
}

/** Una reserva propia que empieza con lo que trajo el server y se actualiza sola. */
export function useMiReservaEnVivo(inicial: MiReserva) {
  const { codigo } = inicial;
  const pedir = useCallback((senal: AbortSignal) => consultarMiReservaEnVivo(codigo, senal), [codigo]);
  const { valor, error } = useConsultaEnVivo(pedir, escucharMisReservas);
  return { reserva: valor ?? inicial, error };
}
