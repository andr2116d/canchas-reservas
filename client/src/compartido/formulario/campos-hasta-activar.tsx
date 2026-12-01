"use client";

import type { ReactNode } from "react";
import { usePaginaActiva } from "./use-pagina-activa";

/**
 * Agrupa los campos de un formulario y los deja deshabilitados hasta que la página se activa:
 * antes, el navegador enviaría el formulario por su cuenta y dejaría lo escrito en la dirección.
 */
export function CamposHastaActivar({ className = "", children }: { className?: string; children: ReactNode }) {
  const paginaActiva = usePaginaActiva();

  return (
    <fieldset disabled={!paginaActiva} className={`m-0 min-w-0 border-0 p-0 ${className}`}>
      {children}
    </fieldset>
  );
}
