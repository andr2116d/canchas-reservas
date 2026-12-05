import type { ReactNode } from "react";

/** Una pregunta que se abre al tocarla, con su respuesta. */
export function Pregunta({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="pregunta-frecuente">
      <summary>{titulo}</summary>
      <div className="pregunta-frecuente__respuesta">{children}</div>
    </details>
  );
}

/** Un tema de las preguntas, con su título y un ancla para llegar desde el índice. */
export function TemaDePreguntas({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="tema-de-preguntas">
      <h2 id={`${id}-titulo`} className="tema-de-preguntas__titulo">{titulo}</h2>
      <div className="flex flex-col gap-2.5">{children}</div>
    </section>
  );
}

export const ENLACE_DE_RESPUESTA = "font-bold text-botella underline decoration-botella/30 underline-offset-4";
