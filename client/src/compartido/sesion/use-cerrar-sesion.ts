"use client";

import { useState } from "react";
import { cerrarSesion } from "./sesion.api";
import { RUTA_DE_ACCESO } from "./destino-de-sesion";
import { salirDelPanel } from "./use-vigencia-de-sesion";

/** Cierra la sesión y va a `salida`; si falla, deja el error para mostrarlo. */
export function useCerrarSesion(salida: string = RUTA_DE_ACCESO) {
  const [cerrando, setCerrando] = useState(false);
  const [error, setError] = useState(false);

  async function cerrar() {
    setError(false);
    setCerrando(true);
    try {
      await cerrarSesion();
      salirDelPanel(salida);
    } catch {
      setError(true);
      setCerrando(false);
    }
  }

  return { cerrar, cerrando, error };
}
