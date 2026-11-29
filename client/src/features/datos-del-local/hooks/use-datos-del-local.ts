"use client";

import { useFormularioDeVersion } from "@/compartido/formulario/use-formulario-de-version";
import { esquemaDeDatosDelLocal } from "../esquemas/datos-del-local.schema";
import { guardarDatosDelLocal } from "../servicios/datos-del-local.api";
import type { VersionDelLocal } from "../servicios/datos-del-local";

const MENSAJES = {
  guardado: "Datos del local guardados. Ya se muestran en la web y en las hojas nuevas del Libro de Reclamaciones.",
  sinCambios: "No había cambios: los datos del local siguen igual.",
};

/** Edita los datos del local; sin datos guardados, empieza con el formulario vacío. */
export function useDatosDelLocal(vigente: VersionDelLocal | null) {
  return useFormularioDeVersion({
    esquema: esquemaDeDatosDelLocal,
    valoresIniciales: {
      razonSocial: vigente?.razonSocial ?? "",
      ruc: vigente?.ruc ?? "",
      direccion: vigente?.direccion ?? "",
      distrito: vigente?.distrito ?? "",
      celular: vigente?.celular ?? "",
      fijo: vigente?.fijo ?? "",
      correo: vigente?.correo ?? "",
    },
    guardar: guardarDatosDelLocal,
    mensajes: MENSAJES,
  });
}
