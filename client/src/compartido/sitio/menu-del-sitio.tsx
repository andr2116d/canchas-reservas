"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { esSeccionActual } from "@/compartido/marco/secciones-del-panel";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { EnlaceDePaginaCompleta } from "./enlace-de-pagina-completa";
import { SECCIONES_DE_LA_PORTADA } from "./rutas-del-sitio";

interface MenuDelSitioProps {
  /** Por defecto, las del sitio; con la cuenta de jugador, las suyas. */
  secciones?: readonly { ruta: string; texto: string }[];
  mostrarIngreso?: boolean;
}

/** «Mi previa» solo se marca en su ruta exacta: sus reservas tienen su propio enlace. */
const INICIO_DEL_JUGADOR = "/inicio";

/**
 * Las secciones de la barra, con la actual marcada: en pantallas anchas a la vista; en el celular,
 * tras «Menú». Sin sesión, el menú del celular también lleva a ingresar, porque ahí no hay espacio.
 */
export function MenuDelSitio({ secciones = SECCIONES_DE_LA_PORTADA, mostrarIngreso = false }: MenuDelSitioProps) {
  const [abierto, setAbierto] = useState(false);
  const rutaActual = usePathname();
  return (
    <>
      <nav id="menu-del-sitio" aria-label="Principal" data-abierto={abierto ? "" : undefined} className="menu-del-sitio">
        <ul>
          {secciones.map((seccion) => (
            <li key={seccion.ruta}>
              <Link href={seccion.ruta} aria-current={esSeccionActual(seccion, INICIO_DEL_JUGADOR, rutaActual) ? "page" : undefined} onClick={() => setAbierto(false)}>
                {seccion.texto}
              </Link>
            </li>
          ))}
          {mostrarIngreso && (
            <li className="lg:hidden">
              <EnlaceDePaginaCompleta href={RUTA_DE_ACCESO}>Ingresar</EnlaceDePaginaCompleta>
            </li>
          )}
        </ul>
      </nav>
      <button type="button" aria-expanded={abierto} aria-controls="menu-del-sitio" onClick={() => setAbierto(!abierto)} className="menu-del-sitio__boton">
        {abierto ? "Cerrar" : "Menú"}
      </button>
    </>
  );
}
