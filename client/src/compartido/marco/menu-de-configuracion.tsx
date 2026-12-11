"use client";

import Link from "next/link";
import { useId } from "react";
import { esSeccionActual, type Seccion } from "./secciones-del-panel";
import { useMenuDesplegable } from "./use-menu-desplegable";

interface MenuDeConfiguracionProps {
  inicio: string;
  secciones: Seccion[];
}

/**
 * Menú «Configuración» dentro de la barra de navegación: agrupa las secciones que se
 * consultan o cambian con menos frecuencia para dejar libres las operativas del día.
 */
export function MenuDeConfiguracion({ inicio, secciones }: MenuDeConfiguracionProps) {
  const { abierto, alternar, cerrarMenu, contenedor, boton, ruta } = useMenuDesplegable();
  const id = useId();
  const enConfiguracion = secciones.some((seccion) => esSeccionActual(seccion, inicio, ruta));

  return (
    <div ref={contenedor} className="menu-de-configuracion">
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        onClick={alternar}
        data-actual={enConfiguracion ? "true" : undefined}
        className="barra-de-vidrio__seccion"
      >
        <span>Configuración</span>
        <svg aria-hidden="true" viewBox="0 0 12 12" className="menu-de-la-cuenta__flecha size-3" focusable="false">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {abierto && (
        <div id={id} className="menu-de-la-cuenta__panel menu-de-configuracion__panel">
          <ul className="flex flex-col">
            {secciones.map((seccion) => {
              const actual = esSeccionActual(seccion, inicio, ruta);
              return (
                <li key={seccion.ruta}>
                  <Link
                    href={seccion.ruta}
                    onClick={cerrarMenu}
                    aria-current={actual ? "page" : undefined}
                    className="menu-de-la-cuenta__opcion"
                  >
                    {seccion.texto}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
