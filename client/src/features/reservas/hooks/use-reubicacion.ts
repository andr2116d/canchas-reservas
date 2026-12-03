"use client";

import { useCallback, useEffect, useState } from "react";
import type { RespuestaDeLaApi } from "@/compartido/api/enviar-json";
import { consultarReubicacion, type OpcionesDeReubicacion } from "../servicios/reubicacion.api";

/** La reserva y las canchas libres para su turno; `recargar` las vuelve a pedir si alguna se ocupó. */
export function useReubicacion(codigo: string) {
  const [consulta, setConsulta] = useState<RespuestaDeLaApi<OpcionesDeReubicacion>>();
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const control = new AbortController();
    void consultarReubicacion(codigo, control.signal).then((respuesta) => {
      if (!control.signal.aborted) setConsulta(respuesta);
    });
    return () => control.abort();
  }, [codigo, version]);
  const recargar = useCallback(() => setVersion((actual) => actual + 1), []);
  return { consulta, recargar };
}
