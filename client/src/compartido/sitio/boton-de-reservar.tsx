"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RUTA_DE_RESERVAR } from "./rutas-del-sitio";

/** La acción principal de la barra: lleva a elegir el turno y se marca cuando ya se está ahí. */
export function BotonDeReservar() {
  const enReservar = usePathname() === RUTA_DE_RESERVAR;
  return (
    <Link href={RUTA_DE_RESERVAR} aria-current={enReservar ? "page" : undefined} className="boton-del-sitio boton-del-sitio--capitan">
      Reservar
    </Link>
  );
}
