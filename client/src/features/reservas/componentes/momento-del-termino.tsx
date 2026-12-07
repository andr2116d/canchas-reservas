"use client";

import { useState } from "react";
import { esFechaReal } from "@/compartido/calendario/fechas-del-calendario";
import { SelectorDeFecha } from "@/compartido/calendario/selector-de-fecha";
import { MarcadorDeHora } from "@/compartido/marcador/marcador-de-hora";
import { diaEnLima, horaEnLima } from "@/compartido/ui/fecha-en-lima";
import type { RevisionDelCierre } from "../servicios/finalizacion.api";

/**
 * La fecha y la hora real de término en Lima, con el calendario y el marcador de La Previa. Empieza
 * en este momento y solo ofrece días entre el check-in y hoy; el formulario lo lee como `finReal`.
 */
export function MomentoDelTermino({ revision }: { revision: RevisionDelCierre }) {
  const [fecha, setFecha] = useState(() => diaEnLima(revision.ahora));
  const [hora, setHora] = useState(() => horaEnLima(revision.ahora));

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 font-semibold">Fecha y hora real de término (Lima)</legend>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <label htmlFor="fin-real-fecha" className="text-sm font-semibold">Fecha real de término</label>
          <SelectorDeFecha
            id="fin-real-fecha"
            etiqueta="Fecha real de término"
            valor={fecha}
            alCambiar={setFecha}
            hoy={diaEnLima(revision.ahora)}
            minimo={revision.checkInEn ? diaEnLima(revision.checkInEn) : undefined}
            maximo={diaEnLima(revision.ahora)}
            className="w-44"
          />
        </div>
        <MarcadorDeHora id="fin-real-hora" etiqueta="Hora real de término" valor={hora} alCambiar={setHora} chico />
      </div>
      <input type="hidden" name="finReal" value={esFechaReal(fecha) ? `${fecha}T${hora}` : ""} />
    </fieldset>
  );
}
