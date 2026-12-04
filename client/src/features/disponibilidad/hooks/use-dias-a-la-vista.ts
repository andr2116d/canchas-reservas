"use client";

import { useSyncExternalStore } from "react";

const CELULAR = "(max-width: 639px)";
const CELULAR_ANGOSTO = "(max-width: 359px)";

// Sin matchMedia (navegadores muy viejos) se usa la tira ancha.
function suscribir(avisar: () => void) {
  const consultas = [window.matchMedia?.(CELULAR), window.matchMedia?.(CELULAR_ANGOSTO)];
  consultas.forEach((consulta) => consulta?.addEventListener("change", avisar));
  return () => consultas.forEach((consulta) => consulta?.removeEventListener("change", avisar));
}

function diasSegunElAncho(): number {
  if (window.matchMedia?.(CELULAR_ANGOSTO).matches) return 4;
  return window.matchMedia?.(CELULAR).matches ? 5 : 7;
}

/** Cuántos días entran en la tira: cuatro en un celular angosto, cinco en uno común, siete en pantallas anchas. */
export function useDiasALaVista(): number {
  return useSyncExternalStore(suscribir, diasSegunElAncho, () => 7);
}
