"use client";

import { useCallback } from "react";
import { useConsulta } from "@/compartido/api/use-consulta";
import { consultarReubicacion } from "../servicios/reubicacion.api";

/** La reserva y las canchas libres para su turno; `recargar` las vuelve a pedir si alguna se ocupó. */
export function useReubicacion(codigo: string) {
  const consultar = useCallback((senal: AbortSignal) => consultarReubicacion(codigo, senal), [codigo]);
  const { respuesta, recargar } = useConsulta(consultar, true);
  return { consulta: respuesta, recargar };
}
