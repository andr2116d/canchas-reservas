"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconoDeSeccion } from "./icono-de-seccion";
import { RUTA_DE_RESERVAR } from "./rutas-del-sitio";

/**
 * La acción principal de la barra en pantallas anchas: lleva a elegir el turno y se marca cuando ya
 * se está ahí. En el celular reservar va al centro de la barra de abajo.
 */
export function BotonDeReservar() {
  const enReservar = usePathname() === RUTA_DE_RESERVAR;
  return (
    <Link href={RUTA_DE_RESERVAR} aria-current={enReservar ? "page" : undefined} className="boton-del-sitio boton-del-sitio--reservar boton-del-sitio--solo-pantalla-ancha">
      <IconoDeSeccion icono="reservar" />
      Reservar
    </Link>
  );
}
