"use client";

import { type RefObject, useEffect } from "react";
import { sinMovimiento } from "@/compartido/ui/sin-movimiento";

/** Cuánto hay que bajar (en px) para que la barra pase abajo, pasado el título de la página. */
export const BAJA_DESDE = 140;
/** Para volver arriba hay que subir hasta aquí: un roce cerca del límite no la hace ir y venir. */
export const SUBE_ANTES_DE = 60;

const DURACION_DEL_VIAJE = 420;

/**
 * Lleva la barra a su lugar nuevo y la hace viajar desde donde estaba: mide antes y después del
 * cambio y anima la diferencia, marcada con `data-viajando`. Si no se movió (pantallas anchas) o se
 * pidió menos movimiento, no anima.
 */
function moverConViaje(barra: HTMLElement, abajo: boolean) {
  const antes = barra.getBoundingClientRect().top;
  barra.getAnimations?.().forEach((viaje) => viaje.cancel());
  barra.toggleAttribute("data-abajo", abajo);
  const distancia = antes - barra.getBoundingClientRect().top;
  if (distancia === 0 || typeof barra.animate !== "function" || sinMovimiento()) return;
  const viaje = barra.animate([{ transform: `translateY(${distancia}px)` }, { transform: "none" }], { duration: DURACION_DEL_VIAJE, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  barra.toggleAttribute("data-viajando", true);
  // Un viaje cortado por otro avisa tarde: solo se vuelve a tocar cuando no queda ninguno en curso.
  viaje.onfinish = viaje.oncancel = () => {
    if (!barra.getAnimations().some((otro) => otro.playState === "running")) barra.removeAttribute("data-viajando");
  };
}

/**
 * En el celular la barra empieza arriba, con la marca, y al bajar la página viaja hasta abajo, cerca
 * del pulgar; al volver al comienzo, sube. Marca la barra con `data-abajo`; el CSS la ubica.
 */
export function useBarraQueBaja(barra: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const elemento = barra.current;
    if (!elemento) return;
    let abajo = window.scrollY > BAJA_DESDE;
    elemento.toggleAttribute("data-abajo", abajo);
    let cuadro = 0;
    const ubicar = () => {
      const debeIrAbajo = abajo ? window.scrollY >= SUBE_ANTES_DE : window.scrollY > BAJA_DESDE;
      if (debeIrAbajo === abajo) return;
      abajo = debeIrAbajo;
      moverConViaje(elemento, abajo);
    };
    const alDesplazar = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(ubicar);
    };
    window.addEventListener("scroll", alDesplazar, { passive: true });
    return () => {
      window.removeEventListener("scroll", alDesplazar);
      cancelAnimationFrame(cuadro);
    };
  }, [barra]);
}
