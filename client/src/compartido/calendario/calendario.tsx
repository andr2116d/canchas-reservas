"use client";

import { AniosDelCalendario, MesesDelCalendario } from "./anios-y-meses-del-calendario";
import { DiasDelCalendario, type RangoResaltado } from "./dias-del-calendario";
import { dentroDelRango, type RangoPermitido } from "./fechas-del-calendario";
import { useCalendario } from "./use-calendario";

export interface CalendarioProps {
  valor: string;
  hoy: string;
  permitido: RangoPermitido;
  resaltado?: RangoResaltado;
  empezarPorElAnio: boolean;
  opcional: boolean;
  alElegir: (fecha: string) => void;
  alCerrar: () => void;
}

const ACCION = "rounded-lg px-3 py-2 text-sm font-bold text-botella transition-colors hover:bg-tiza focus-visible:outline-2 focus-visible:outline-botella";

/** El calendario de La Previa: días, meses o años, y al pie los atajos que aplican. */
export function Calendario({ valor, hoy, permitido, resaltado, empezarPorElAnio, opcional, alElegir, alCerrar }: CalendarioProps) {
  const calendario = useCalendario({ valor, hoy, permitido, empezarPorElAnio, alElegir });
  const conHoy = dentroDelRango(hoy, permitido);

  return (
    <div className="flex flex-col">
      {calendario.vista === "dias" && <DiasDelCalendario calendario={calendario} valor={valor} hoy={hoy} permitido={permitido} resaltado={resaltado} alElegir={alElegir} />}
      {calendario.vista === "meses" && <MesesDelCalendario calendario={calendario} permitido={permitido} />}
      {calendario.vista === "anios" && <AniosDelCalendario calendario={calendario} permitido={permitido} />}
      <div className={`flex items-center justify-between gap-2 border-t border-linea px-2 py-1.5 ${conHoy || (opcional && valor) ? "" : "sm:hidden"}`}>
        <div className="flex gap-1">
          {conHoy && (
            <button type="button" onClick={() => alElegir(hoy)} className={ACCION}>
              Hoy
            </button>
          )}
          {opcional && valor && (
            <button type="button" onClick={() => alElegir("")} className={`${ACCION} text-grava`}>
              Borrar
            </button>
          )}
        </div>
        <button type="button" onClick={alCerrar} className={`${ACCION} sm:hidden`}>
          Cerrar
        </button>
      </div>
    </div>
  );
}
