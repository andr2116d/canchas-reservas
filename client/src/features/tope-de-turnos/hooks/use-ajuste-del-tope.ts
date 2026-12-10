"use client";

import { useFormularioDeVersion } from "@/compartido/formulario/use-formulario-de-version";
import { esquemaDelTope } from "../esquemas/tope-de-turnos.schema";
import { guardarTope } from "../servicios/tope-de-turnos.api";
import type { TopeConsultado } from "../servicios/tope-de-turnos";

const MENSAJES = {
  guardado: "Turnos guardados. Rigen para las reservas nuevas; las ya hechas no cambian.",
  sinCambios: "No había cambios: los turnos siguen igual.",
};

/** Edita el tope sobre la versión que se leyó, sin pisar el de otra persona. */
export function useAjusteDelTope(consultado: TopeConsultado) {
  return useFormularioDeVersion({
    esquema: esquemaDelTope,
    valoresIniciales: { turnos: String(consultado.turnos) },
    guardar: guardarTope,
    mensajes: MENSAJES,
    version: consultado.version,
  });
}
