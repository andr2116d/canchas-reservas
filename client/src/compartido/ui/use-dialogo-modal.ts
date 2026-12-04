"use client";

import { useEffect, useRef } from "react";

/**
 * Abre y cierra un <dialog> modal según `abierto`. Al navegar, Next oculta la página sin
 * desmontarla: un diálogo modal que siguiera abierto dejaría inerte la página nueva hasta
 * recargar. Por eso se cierra al ocultarse, sin avisar a `alCerrar`, y se reabre al volver.
 */
export function useDialogoModal(abierto: boolean, alCerrar: () => void) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const cerradoAlOcultarse = useRef(false);

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (abierto && !elemento.open) elemento.showModal();
    if (!abierto && elemento.open) elemento.close();
    return () => {
      if (!elemento.open) return;
      cerradoAlOcultarse.current = true;
      elemento.close();
    };
  }, [abierto]);

  /** Para el `onClose` del diálogo: solo avisa cuando lo cerró la persona. */
  function alCerrarElDialogo() {
    if (cerradoAlOcultarse.current) {
      cerradoAlOcultarse.current = false;
      return;
    }
    alCerrar();
  }

  return { dialogo, alCerrarElDialogo };
}
