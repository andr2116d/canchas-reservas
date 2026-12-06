"use client";

import { useCallback, useEffect, useState } from "react";
import type { RespuestaDeLaApi } from "./enviar-json";

/**
 * Pide datos a la API y cancela el pedido anterior si cambia `consultar` o se desmonta. Mientras
 * llega una respuesta nueva da `undefined`, salvo que se pida conservar la anterior al recargar.
 * `consultar` debe ser estable (una función del módulo o un `useCallback`).
 */
export function useConsulta<T>(
  consultar: (senal: AbortSignal) => Promise<RespuestaDeLaApi<T>>,
  conservarDuranteRecarga = false,
) {
  const [revision, setRevision] = useState(0);
  const [resultado, setResultado] = useState<{
    consultar: typeof consultar; revision: number; respuesta: RespuestaDeLaApi<T>;
  }>();
  useEffect(() => {
    const control = new AbortController();
    void consultar(control.signal).then((respuesta) => {
      if (!control.signal.aborted) setResultado({ consultar, revision, respuesta });
    });
    return () => control.abort();
  }, [consultar, revision]);
  const recargar = useCallback(() => setRevision((actual) => actual + 1), []);
  const vigente = resultado?.consultar === consultar && (conservarDuranteRecarga || resultado.revision === revision);
  return { respuesta: vigente ? resultado.respuesta : undefined, recargar };
}
