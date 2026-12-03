"use client";

import { useEffect, useState } from "react";
import type { RespuestaDeLaApi } from "@/compartido/api/enviar-json";
import { consultarAusencia, type DetalleDeLaAusencia } from "../servicios/ausencia.api";

/** La reserva tal como la ve quien marca o corrige su ausencia. */
export function useAusencia(codigo: string) {
  const [resultado, setResultado] = useState<RespuestaDeLaApi<DetalleDeLaAusencia>>();
  useEffect(() => {
    const control = new AbortController();
    void consultarAusencia(codigo, control.signal).then((respuesta) => {
      if (!control.signal.aborted) setResultado(respuesta);
    });
    return () => control.abort();
  }, [codigo]);
  return resultado;
}
