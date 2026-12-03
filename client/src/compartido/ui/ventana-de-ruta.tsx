"use client";

import { useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useRef } from "react";

interface VentanaDeRutaProps {
  /** Qué hace la ventana, para quien usa lector de pantalla. */
  etiqueta: string;
  children: ReactNode;
}

/**
 * Una página que se abre encima de la que se estaba viendo, sin salir de ella. Usa el diálogo
 * del navegador (foco atrapado, Escape y fondo inerte); al cerrarla vuelve a la página anterior.
 */
export function VentanaDeRuta({ etiqueta, children }: VentanaDeRutaProps) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const elemento = dialogo.current;
    if (elemento && !elemento.open) elemento.showModal();
  }, []);

  // El clic en el fondo llega al propio diálogo; un clic en la tarjeta llega a lo que hay dentro.
  function alHacerClic(evento: MouseEvent<HTMLDialogElement>) {
    if (evento.target === evento.currentTarget) dialogo.current?.close();
  }

  return (
    <dialog ref={dialogo} aria-label={etiqueta} onClose={() => router.back()} onClick={alHacerClic} className="ventana-de-ruta">
      <div className="ventana-de-ruta__tarjeta">
        <button type="button" onClick={() => dialogo.current?.close()} aria-label="Cerrar y volver" className="ventana-de-ruta__cerrar">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {children}
      </div>
    </dialog>
  );
}
