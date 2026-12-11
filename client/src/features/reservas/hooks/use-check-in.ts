"use client";

import { useCallback } from "react";
import { useConsulta } from "@/compartido/api/use-consulta";
import { consultarCheckIn } from "../servicios/check-in.api";

/** La reserva tal como la ve recepción al hacer su check-in, y cómo volver a pedirla. */
export function useCheckIn(codigo: string) {
  const consultar = useCallback((senal: AbortSignal) => consultarCheckIn(codigo, senal), [codigo]);
  return useConsulta(consultar);
}
