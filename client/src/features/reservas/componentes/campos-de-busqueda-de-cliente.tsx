"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { CamposDelDocumento } from "@/compartido/formulario/campos-del-documento";
import { filtrarCelular } from "@/compartido/formulario/filtros-de-entrada";
import type { DatosDeBusqueda } from "../esquemas/recepcion.schema";

/** Buscar a un cliente por su documento o por su celular, dentro del formulario de `esquemaDeBusqueda`. */
export function CamposDeBusquedaDeCliente({ deshabilitados }: { deshabilitados: boolean }) {
  const { control, register } = useFormContext<DatosDeBusqueda>();
  const por = useWatch({ control, name: "por" });
  return (
    <fieldset disabled={deshabilitados} className="flex flex-col gap-4">
      <legend className="mb-2 text-sm font-semibold">Buscar por</legend>
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2"><input type="radio" value="documento" className="accent-botella" {...register("por")} /> Documento</label>
        <label className="flex items-center gap-2"><input type="radio" value="celular" className="accent-botella" {...register("por")} /> Celular</label>
      </div>
      {por === "documento" ? <CamposDelDocumento /> : <CampoDeTexto nombre="celular" etiqueta="Número de celular" inputMode="tel" filtrarEntrada={filtrarCelular} />}
    </fieldset>
  );
}
