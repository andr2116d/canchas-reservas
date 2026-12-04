"use client";

import { useEffect } from "react";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";

/**
 * Llegar a ingresar o a crear la cuenta desde fuera del sitio (un panel, cerrar la sesión) abriría
 * la ventana sin ninguna página detrás: en ese caso se carga la página completa de esa dirección.
 */
export function CargarPaginaCompleta() {
  useEffect(() => window.location.replace(window.location.href), []);
  return <CargaDeContenido texto="Cargando…" />;
}
