"use client";

import { useCallback } from "react";
import { useConsulta } from "@/compartido/api/use-consulta";
import { consultarAusencia } from "../servicios/ausencia.api";

/** La reserva tal como la ve quien marca o corrige su ausencia. */
export function useAusencia(codigo: string) {
  const consultar = useCallback((senal: AbortSignal) => consultarAusencia(codigo, senal), [codigo]);
  return useConsulta(consultar).respuesta;
}
