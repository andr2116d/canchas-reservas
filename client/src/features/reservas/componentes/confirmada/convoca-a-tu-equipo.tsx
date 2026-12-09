"use client";

import type { MouseEvent } from "react";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";

/**
 * El mensaje para el grupo del partido, como se verá en el chat. «Enviar al grupo» abre el menú de
 * compartir del teléfono; si el navegador no lo tiene, WhatsApp con el mensaje escrito.
 */
export function ConvocaATuEquipo({ mensaje }: { mensaje: string }) {
  const avisar = useAvisar();
  const enviar = (evento: MouseEvent<HTMLAnchorElement>) => {
    if (typeof navigator.share !== "function") return;
    evento.preventDefault();
    // Cerrar el menú sin elegir a quién enviar no es un error.
    navigator.share({ text: mensaje }).catch(() => undefined);
  };
  const copiar = () =>
    navigator.clipboard.writeText(mensaje).then(
      () => avisar("Copiamos el mensaje."),
      () => avisar("No pudimos copiarlo: selecciona el mensaje y cópialo."),
    );
  return (
    <section aria-labelledby="convoca-a-tu-equipo" className="convoca-a-tu-equipo">
      <h2 id="convoca-a-tu-equipo">Convoca a tu equipo</h2>
      <p className="convoca-a-tu-equipo__burbuja">{mensaje}</p>
      <div className="convoca-a-tu-equipo__acciones">
        <a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer" onClick={enviar} className="convoca-a-tu-equipo__enviar">
          Enviar al grupo
        </a>
        <button type="button" onClick={() => void copiar()} className="convoca-a-tu-equipo__copiar">Copiar mensaje</button>
      </div>
    </section>
  );
}
