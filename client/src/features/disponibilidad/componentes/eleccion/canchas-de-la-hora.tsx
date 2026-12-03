"use client";

import { useState } from "react";
import { TEXTO_DE_CARACTERISTICA, type Caracteristica } from "@/compartido/canchas/caracteristicas";
import { PlantaDeCancha } from "@/compartido/canchas/planta-de-cancha";
import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { CanchaALaHora } from "../../utilidades/turnos-por-hora";
import { TEXTO_DEL_ESTADO } from "../../utilidades/textos-del-mapa";

interface CanchasDeLaHoraProps {
  tipo: TipoDeCancha;
  desde: string;
  canchas: CanchaALaHora[];
  elegidaId?: number;
  esSugerida: boolean;
  caracteristicas: Partial<Record<number, Caracteristica[]>>;
  alElegir: (canchaId: number) => void;
}

function textoDelBotonDePlegadas(cantidad: number, abiertas: boolean): string {
  if (abiertas) return cantidad === 1 ? "Ocultar la que no está libre" : "Ocultar las que no están libres";
  return cantidad === 1 ? "Ver también la que no está libre" : `Ver también las ${cantidad} que no están libres`;
}

function FichaDeLaCancha({ tipo, item, elegida, sugerida, detalles, alElegir }: {
  tipo: TipoDeCancha; item: CanchaALaHora; elegida: boolean; sugerida: boolean; detalles: Caracteristica[]; alElegir: () => void;
}) {
  const { cancha, estado } = item;
  const libre = estado === "DISPONIBLE";
  return (
    <button type="button" disabled={!libre} aria-pressed={elegida} aria-label={`${cancha.nombre}, ${TEXTO_DEL_ESTADO[estado].toLowerCase()}`} onClick={alElegir} data-estado={estado} className="ficha-de-eleccion">
      <PlantaDeCancha tipo={tipo} tieneIluminacion={cancha.tieneIluminacion} juntoALaPared={detalles.includes("JUNTO_A_LA_PARED")} className="ficha-de-eleccion__planta" />
      {sugerida && <span className="ficha-de-eleccion__sugerida">Sugerida</span>}
      <span className="font-titular text-2xl leading-none font-black">{cancha.nombre}</span>
      <span className="flex flex-wrap items-center gap-1 text-xs text-grava">
        <span className="font-semibold">{libre ? (cancha.tieneIluminacion ? "Libre · con luz" : "Libre · solo de día") : TEXTO_DEL_ESTADO[estado]}</span>
        {detalles.map((d) => <span key={d} className="rounded-full bg-tiza px-2 py-0.5 font-bold text-botella">{TEXTO_DE_CARACTERISTICA[d]}</span>)}
      </span>
    </button>
  );
}

/** Las canchas del tipo a esa hora: primero las libres; las demás, plegadas para no abrumar. */
export function CanchasDeLaHora({ tipo, desde, canchas, elegidaId, esSugerida, caracteristicas, alElegir }: CanchasDeLaHoraProps) {
  const [verTodas, setVerTodas] = useState(false);
  const noLibres = canchas.filter((c) => c.estado !== "DISPONIBLE");
  const visibles = verTodas ? canchas : canchas.filter((c) => c.estado === "DISPONIBLE");
  return (
    <div role="group" aria-label={`Canchas a las ${desde}`} className="flex flex-col gap-3">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(10.5rem,100%),1fr))] gap-3">
        {visibles.map((item) => (
          <li key={item.cancha.id} className="flex">
            <FichaDeLaCancha
              tipo={tipo}
              item={item}
              elegida={item.cancha.id === elegidaId}
              sugerida={esSugerida && item.cancha.id === elegidaId}
              detalles={caracteristicas[item.cancha.id] ?? []}
              alElegir={() => alElegir(item.cancha.id)}
            />
          </li>
        ))}
      </ul>
      {noLibres.length > 0 && (
        <button type="button" aria-expanded={verTodas} onClick={() => setVerTodas(!verTodas)} className="w-fit text-sm font-bold text-botella underline underline-offset-4">
          {textoDelBotonDePlegadas(noLibres.length, verTodas)}
        </button>
      )}
    </div>
  );
}
