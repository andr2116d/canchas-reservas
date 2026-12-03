"use client";

import { Controller, useFormContext } from "react-hook-form";
import { EleccionDeDias } from "@/compartido/horario/eleccion-de-dias";
import type { DatosDelFormularioDeHorario } from "../esquemas/horario.schema";

/** Días de la semana en que abre el local, con atajos para elegir varios de una vez. */
export function DiasQueAbre() {
  const { control } = useFormContext<DatosDelFormularioDeHorario>();
  return (
    <Controller
      control={control}
      name="abiertos"
      render={({ field }) => <EleccionDeDias id="dias-que-abre" etiqueta="Días que abre" accion="Abre el" dias={field.value} alCambiar={field.onChange} />}
    />
  );
}
