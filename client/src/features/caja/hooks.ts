"use client";

import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import type { RespuestaDeLaApi } from "@/compartido/api/enviar-json";

export function useConsultaDeCaja<T>(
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

export function useCorreccionesDeCaja(recargar: () => void) {
  useEffect(() => {
    const canal = io("/caja", { path: "/api/tiempo-real", addTrailingSlash: false });
    canal.on("correccion-confirmada", recargar);
    return () => {
      canal.off("correccion-confirmada", recargar);
      canal.disconnect();
    };
  }, [recargar]);
}
