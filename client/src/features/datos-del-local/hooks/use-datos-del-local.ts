"use client";

import type { HorarioDeOficina } from "@/compartido/club/servicios/club";
import { useFormularioDeVersion } from "@/compartido/formulario/use-formulario-de-version";
import { esquemaDeDatosDelLocal } from "../esquemas/datos-del-local.schema";
import { guardarDatosDelLocal } from "../servicios/datos-del-local.api";
import type { VersionDelLocal } from "../servicios/datos-del-local";

/** Mientras no se guarde, se propone el horario de oficina que indicó administración. */
const HORARIO_DE_OFICINA_PROPUESTO: HorarioDeOficina = { dias: ["LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES"], abre: "08:00", cierra: "16:00" };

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
      horarioDeOficina: vigente?.horarioDeOficina ?? HORARIO_DE_OFICINA_PROPUESTO,
    },
    // Los datos del local aún no se guardan sobre una versión leída.
    guardar: (datos) => guardarDatosDelLocal(datos),
    mensajes: MENSAJES,
  });
}
