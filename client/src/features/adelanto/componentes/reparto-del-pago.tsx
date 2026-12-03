"use client";

import { useWatch } from "react-hook-form";
import { esquemaDelAdelanto } from "../esquemas/adelanto.schema";

const TURNO_DE_EJEMPLO = 100;

/** Cómo se reparte un turno de S/ 100 entre lo que se paga al separar y lo que queda para el local. */
export function RepartoDelPago() {
  const porcentaje = useWatch<{ porcentaje: string }, "porcentaje">({ name: "porcentaje" });
  if (!esquemaDelAdelanto.safeParse({ porcentaje }).success) return null;
  const alSeparar = (TURNO_DE_EJEMPLO * Number(porcentaje)) / 100;
  const enElLocal = TURNO_DE_EJEMPLO - alSeparar;

  return (
    <figure className="flex flex-col gap-2 rounded-xl bg-tiza p-3.5">
      <figcaption className="text-xs text-grava">{`En un turno de S/ ${TURNO_DE_EJEMPLO}`}</figcaption>
      <div aria-hidden="true" className="flex h-2.5 overflow-hidden rounded-full bg-linea">
        <div className="rounded-full bg-botella transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${porcentaje}%` }} />
      </div>
      <p className="flex flex-wrap justify-between gap-x-4 text-sm tabular-nums">
        <span><strong className="text-tinta">{`S/ ${alSeparar}`}</strong> <span className="text-grava">al separar</span></span>
        {enElLocal > 0 && <span><strong className="text-tinta">{`S/ ${enElLocal}`}</strong> <span className="text-grava">en el local</span></span>}
      </p>
    </figure>
  );
}
