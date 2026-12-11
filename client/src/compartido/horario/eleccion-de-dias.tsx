"use client";

import { DIAS_DE_LA_SEMANA, type DiaDeLaSemana, NOMBRE_DEL_DIA } from "./horario";

const ATAJOS: { texto: string; dias: DiaDeLaSemana[] }[] = [
  { texto: "Todos los días", dias: [...DIAS_DE_LA_SEMANA] },
  { texto: "Lunes a sábado", dias: DIAS_DE_LA_SEMANA.slice(0, 6) },
  { texto: "Lunes a viernes", dias: DIAS_DE_LA_SEMANA.slice(0, 5) },
];

export const ENLACE =
  "py-0.5 text-sm font-bold text-botella underline decoration-botella/30 underline-offset-4 hover:decoration-botella " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella";

export const CHIP =
  "rounded-full border border-linea bg-papel px-3.5 py-1.5 text-sm font-bold text-grava transition-colors " +
  "hover:border-botella/40 aria-pressed:border-botella aria-pressed:bg-botella aria-pressed:text-papel " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella";

interface EleccionDeDiasProps {
  id: string;
  etiqueta: string;
  /** Lo que el día significa para el lector de pantalla, como «Abre el» o «Atiende el». */
  accion: string;
  dias: readonly DiaDeLaSemana[];
  alCambiar: (dias: DiaDeLaSemana[]) => void;
}

/** Días de la semana a un toque, siempre ordenados de lunes a domingo, con atajos para elegir varios. */
export function EleccionDeDias({ id, etiqueta, accion, dias, alCambiar }: EleccionDeDiasProps) {
  const alternar = (dia: DiaDeLaSemana) =>
    alCambiar(dias.includes(dia) ? dias.filter((elegido) => elegido !== dia) : DIAS_DE_LA_SEMANA.filter((otro) => otro === dia || dias.includes(otro)));
  return (
    <div className="flex flex-col gap-2.5">
      <p id={id} className="text-sm font-bold text-tinta">{etiqueta}</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        <div role="group" aria-labelledby={id} className="flex flex-wrap gap-1.5">
          {DIAS_DE_LA_SEMANA.map((dia) => (
            <button key={dia} type="button" aria-pressed={dias.includes(dia)} aria-label={`${accion} ${NOMBRE_DEL_DIA[dia].toLowerCase()}`} onClick={() => alternar(dia)} className={CHIP}>
              {NOMBRE_DEL_DIA[dia].slice(0, 3)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {ATAJOS.map((atajo) => (
            <button key={atajo.texto} type="button" onClick={() => alCambiar(atajo.dias)} className={ENLACE}>{atajo.texto}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
