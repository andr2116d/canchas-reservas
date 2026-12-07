"use client";

import { type CSSProperties, type RefObject, useEffect, useLayoutEffect, useState } from "react";

const SEPARACION = 8;
const ANCHO_DE_PANTALLA_CHICA = "(max-width: 639px)";

/** Debajo del campo si cabe; si no, encima. Nunca fuera de la pantalla. */
function posicionJuntoAlCampo(campo: HTMLElement, ventana: HTMLElement): CSSProperties {
  if (window.matchMedia?.(ANCHO_DE_PANTALLA_CHICA).matches) return {};
  const borde = campo.getBoundingClientRect();
  const { offsetWidth: ancho, offsetHeight: alto } = ventana;
  const cabeAbajo = borde.bottom + SEPARACION + alto <= window.innerHeight;
  const arriba = cabeAbajo ? borde.bottom + SEPARACION : Math.max(SEPARACION, borde.top - SEPARACION - alto);
  const izquierda = Math.min(Math.max(SEPARACION, borde.left), window.innerWidth - ancho - SEPARACION);
  return { top: arriba, left: izquierda };
}

/**
 * La ventana del calendario va en la capa superior (atributo `popover`), así no la recorta ningún
 * contenedor ni ventana modal. Sigue al campo si la página se mueve y se cierra al tocar fuera.
 */
export function useVentanaDelCalendario(abierta: boolean, campo: RefObject<HTMLElement | null>, ventana: RefObject<HTMLElement | null>, alCerrar: () => void) {
  const [posicion, setPosicion] = useState<CSSProperties>({});

  useLayoutEffect(() => {
    const elemento = ventana.current;
    if (!abierta || !elemento || !campo.current) return;
    if (typeof elemento.showPopover === "function" && !elemento.matches(":popover-open")) elemento.showPopover();
    const ubicar = () => campo.current && setPosicion(posicionJuntoAlCampo(campo.current, elemento));
    ubicar();
    window.addEventListener("resize", ubicar);
    window.addEventListener("scroll", ubicar, true);
    return () => {
      window.removeEventListener("resize", ubicar);
      window.removeEventListener("scroll", ubicar, true);
    };
  }, [abierta, campo, ventana]);

  useEffect(() => {
    if (!abierta) return;
    const alTocar = (evento: PointerEvent) => {
      const tocado = evento.target as Node;
      // En el celular, tocar el fondo oscuro llega a la ventana misma, no a su contenido.
      const enElFondo = tocado === ventana.current;
      if (enElFondo || (!ventana.current?.contains(tocado) && !campo.current?.contains(tocado))) alCerrar();
    };
    document.addEventListener("pointerdown", alTocar);
    return () => document.removeEventListener("pointerdown", alTocar);
  }, [abierta, campo, ventana, alCerrar]);

  return posicion;
}
