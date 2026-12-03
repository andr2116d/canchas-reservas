"use client";

import { useCallback, useState } from "react";

export const ESPERA_AL_DESAFIO = "Espera a que termine la verificación y vuelve a enviar la hoja.";

/** Campo oculto donde el widget de ALTCHA deja la solución dentro del formulario. */
const CAMPO_DE_LA_SOLUCION = "altcha";
const CADA = 200;

const pausa = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

function solucionEn(formulario: HTMLFormElement): string | null {
  const solucion = new FormData(formulario).get(CAMPO_DE_LA_SOLUCION);
  return typeof solucion === "string" && solucion ? solucion : null;
}

/**
 * El desafío anti-bots, solo sin sesión de jugador. Cada solución sirve una vez: tras un envío
 * que no se registró, `renovar` monta otro widget, que pide un desafío nuevo.
 */
export function useDesafioDeLaHoja(activo: boolean, esperaMaxima = 20_000) {
  const [clave, setClave] = useState(0);
  const renovar = useCallback(() => setClave((n) => n + 1), []);
  /**
   * Lo que se suma a la hoja. Si se envía mientras la verificación sigue, espera a que termine;
   * `null` si no terminó a tiempo.
   */
  const esperar = useCallback(
    async (formulario: HTMLFormElement): Promise<{ desafio?: string } | null> => {
      if (!activo) return {};
      for (let esperado = 0; esperado <= esperaMaxima; esperado += CADA) {
        const solucion = solucionEn(formulario);
        if (solucion) return { desafio: solucion };
        await pausa(CADA);
      }
      return null;
    },
    [activo, esperaMaxima],
  );
  return { activo, clave, renovar, esperar };
}
