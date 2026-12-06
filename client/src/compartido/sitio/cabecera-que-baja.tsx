"use client";

import { type ReactNode, useRef } from "react";
import { useBarraQueBaja } from "./use-barra-que-baja";

/** La cabecera de la web: en el celular empieza arriba y baja cerca del pulgar al bajar la página. */
export function CabeceraQueBaja({ children }: { children: ReactNode }) {
  const barra = useRef<HTMLElement>(null);
  useBarraQueBaja(barra);
  return (
    <header ref={barra} className="barra-del-sitio">
      {children}
    </header>
  );
}
