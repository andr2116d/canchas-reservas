"use client";

import { useEffect, useState } from "react";
import { consultarPago, type VistaDelPago } from "../servicios/pago.api";

/** Lo que falta pagar, pedido de nuevo con cada `vuelta`. */
export function useVistaDelPago(codigo: string, vuelta: number) {
  const [vista, setVista] = useState<VistaDelPago>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    let vigente = true;
    void consultarPago(codigo).then((resultado) => {
      if (!vigente) return;
      if (resultado.tipo === "error") return setError(resultado.mensaje);
      setVista(resultado.vista);
    });
    return () => {
      vigente = false;
    };
  }, [codigo, vuelta]);
  return { vista, error, setError };
}
