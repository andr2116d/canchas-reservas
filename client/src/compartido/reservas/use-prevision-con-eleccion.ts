"use client";

import { useCallback, useState } from "react";
import type { PrevisionDeCancelacion } from "./cancelacion";
import { type EleccionDeDevolucion, formaPorDefecto } from "./eleccion-de-devolucion";

/** La previsión que se muestra y cómo se recibe la devolución: al mostrar una, se marca la forma por defecto. */
export function usePrevisionConEleccion<P extends PrevisionDeCancelacion>() {
  const [prevision, setPrevision] = useState<P>();
  const [eleccion, setEleccion] = useState<EleccionDeDevolucion>({});
  const mostrar = useCallback((nueva: P | undefined) => {
    setPrevision(nueva);
    setEleccion(nueva ? { forma: formaPorDefecto(nueva) } : {});
  }, []);
  return { prevision, eleccion, setEleccion, mostrar };
}
