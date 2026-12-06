"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { esSeccionActual } from "@/compartido/marco/secciones-del-panel";
import { IconoDeSeccion } from "./icono-de-seccion";
import { RUTA_DE_RESERVAR, SECCIONES_DEL_SITIO, type SeccionDelSitio } from "./rutas-del-sitio";

interface MenuDelSitioProps {
  /** Por defecto, las del sitio; sin cuenta, también reservar; con la cuenta de jugador, las suyas. */
  secciones?: readonly SeccionDelSitio[];
}

/** «Mi previa» solo se marca en su ruta exacta: sus reservas tienen su propio enlace. */
const INICIO_DEL_JUGADOR = "/inicio";

/**
 * Las secciones de la web, con la actual marcada. En pantallas anchas van en la barra de arriba;
 * en el celular, en una barra de vidrio abajo, con su dibujo y reservar destacado al centro.
 */
export function MenuDelSitio({ secciones = SECCIONES_DEL_SITIO }: MenuDelSitioProps) {
  const rutaActual = usePathname();
  return (
    <nav aria-label="Principal" className="menu-del-sitio">
      <ul>
        {secciones.map((seccion) => (
          <li key={seccion.ruta} data-reservar={seccion.ruta === RUTA_DE_RESERVAR ? "" : undefined}>
            <Link href={seccion.ruta} aria-current={esSeccionActual(seccion, INICIO_DEL_JUGADOR, rutaActual) ? "page" : undefined}>
              <span className="menu-del-sitio__icono">
                <IconoDeSeccion icono={seccion.icono} />
              </span>
              {seccion.texto}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
