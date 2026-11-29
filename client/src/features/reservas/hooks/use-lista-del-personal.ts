"use client";

import { useEffect, useState } from "react";
import type { ResultadoEnVivo } from "@/compartido/disponibilidad/use-consulta-en-vivo";

/** Una lista que el personal consulta al abrir la pestaña y vuelve a pedir después de atender algo. */
export function useListaDelPersonal<T>(pedir: (senal?: AbortSignal) => Promise<ResultadoEnVivo<T>>) {
  const [resultado, setResultado] = useState<ResultadoEnVivo<T>>();
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    const control = new AbortController();
    void pedir(control.signal).then((nuevo) => {
      if (!control.signal.aborted) setResultado(nuevo);
    });
    return () => control.abort();
  }, [pedir, vuelta]);

  return {
    valor: resultado?.tipo === "consultado" ? resultado.valor : undefined,
    error: resultado?.tipo === "error" ? resultado.mensaje : undefined,
    recargar: () => setVuelta((anterior) => anterior + 1),
  };
}
