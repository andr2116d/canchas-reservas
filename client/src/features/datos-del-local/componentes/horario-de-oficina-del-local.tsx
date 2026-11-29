"use client";

import { Controller, useFormContext } from "react-hook-form";
import { EleccionDeDias } from "@/compartido/horario/eleccion-de-dias";
import { MarcadorDeHora } from "@/compartido/marcador/marcador-de-hora";
import type { DatosDelFormularioDelLocal } from "../esquemas/datos-del-local.schema";

type CampoDeHora = "horarioDeOficina.abre" | "horarioDeOficina.cierra";

function HoraDeOficina({ nombre, id, etiqueta }: { nombre: CampoDeHora; id: string; etiqueta: string }) {
  const { control } = useFormContext<DatosDelFormularioDelLocal>();
  return (
    <Controller
      control={control}
      name={nombre}
      render={({ field, fieldState }) => <MarcadorDeHora id={id} etiqueta={etiqueta} valor={field.value} alCambiar={field.onChange} error={fieldState.error?.message} chico />}
    />
  );
}

/** Días y horas en que se atienden y responden los reclamos: el horario de oficina. */
export function HorarioDeOficinaDelLocal() {
  const { control, formState } = useFormContext<DatosDelFormularioDelLocal>();
  const errorDeDias = formState.errors.horarioDeOficina?.dias?.message ?? formState.errors.horarioDeOficina?.message;

  return (
    <fieldset className="flex flex-col gap-3 border-t border-linea pt-4">
      <legend className="sr-only">Horario de oficina</legend>
      <p className="text-sm text-grava">En este horario se atienden y responden los reclamos.</p>
      <Controller
        control={control}
        name="horarioDeOficina.dias"
        render={({ field }) => (
          <EleccionDeDias id="dias-de-oficina" etiqueta="Horario de oficina" accion="Atiende el" dias={field.value} alCambiar={field.onChange} />
        )}
      />
      <p aria-live="polite" className="text-sm font-medium text-error empty:hidden">{errorDeDias}</p>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <HoraDeOficina nombre="horarioDeOficina.abre" id="oficina-abre" etiqueta="Desde" />
        <HoraDeOficina nombre="horarioDeOficina.cierra" id="oficina-cierra" etiqueta="Hasta" />
      </div>
    </fieldset>
  );
}
