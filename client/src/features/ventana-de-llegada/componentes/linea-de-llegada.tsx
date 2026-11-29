"use client";

import { useWatch } from "react-hook-form";
import { DibujoDelBalon } from "@/compartido/ui/dibujo-del-balon";
import { type DatosDeVentana, esquemaDeVentana } from "../esquemas/ventana-de-llegada.schema";

/** Turno de ejemplo, en minutos desde la medianoche: las 20:00. */
const INICIO_DE_EJEMPLO = 20 * 60;

const hora = (minutos: number) => `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

/** Lo que dice la línea, en una frase: también es lo que lee un lector de pantalla. */
export function fraseDeLaVentana(antes: number, despues: number): string {
  const inicio = hora(INICIO_DE_EJEMPLO);
  if (antes === 0 && despues === 0) return `Con un turno de las ${inicio}, el check-in solo se puede hacer a las ${inicio}.`;
  return `Con un turno de las ${inicio}, el check-in se puede hacer de ${hora(INICIO_DE_EJEMPLO - antes)} a ${hora(INICIO_DE_EJEMPLO + despues)}.`;
}

/** El rato del check-in sobre una línea, con el balón en el inicio del turno. */
function Recorrido({ antes, despues }: { antes: number; despues: number }) {
  const total = antes + despues;
  const balon = total === 0 ? 50 : (antes / total) * 100;
  const etiqueta = Math.min(Math.max(balon, 18), 82);
  return (
    <div aria-hidden="true" className="flex flex-col gap-1">
      <div className="relative mx-3 h-5">
        <span className="absolute bottom-0 -translate-x-1/2 text-xs whitespace-nowrap text-grava tabular-nums transition-[left] duration-300 motion-reduce:transition-none" style={{ left: `${etiqueta}%` }}>
          empieza <strong className="text-sm text-tinta">{hora(INICIO_DE_EJEMPLO)}</strong>
        </span>
      </div>
      <div className="relative mx-3 h-7">
        <span className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-botella" />
        <span className="absolute top-1/2 left-0 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-papel bg-cancha" />
        <span className="absolute top-1/2 right-0 size-3.5 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-papel bg-cancha" />
        <svg viewBox="-13 -13 26 26" className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 drop-shadow transition-[left] duration-300 motion-reduce:transition-none" style={{ left: `${balon}%` }}>
          <DibujoDelBalon />
        </svg>
      </div>
      <div className="flex justify-between text-xs text-grava tabular-nums">
        <span><strong className="text-sm text-tinta">{hora(INICIO_DE_EJEMPLO - antes)}</strong> se abre</span>
        <span>se cierra <strong className="text-sm text-tinta">{hora(INICIO_DE_EJEMPLO + despues)}</strong></span>
      </div>
    </div>
  );
}

/** Ejemplo vivo de la ventana que se edita: desde y hasta qué hora se hace el check-in de un turno. */
export function LineaDeLlegada() {
  const datos = useWatch<DatosDeVentana>();
  const leidos = esquemaDeVentana.safeParse(datos);
  if (!leidos.success) return null;
  const antes = Number(leidos.data.minutosAntes);
  const despues = Number(leidos.data.minutosDespues);

  return (
    <figure className="flex flex-col gap-3 rounded-xl bg-tiza p-4">
      <Recorrido antes={antes} despues={despues} />
      <figcaption className="text-sm text-grava">{fraseDeLaVentana(antes, despues)}</figcaption>
    </figure>
  );
}
