"use client";

import { useFormularioDeVersion } from "@/compartido/formulario/use-formulario-de-version";
import { esquemaDelAdelanto } from "../esquemas/adelanto.schema";
import { guardarAdelanto } from "../servicios/adelanto.api";
import type { AdelantoConsultado } from "../servicios/adelanto";

/** Edita el adelanto mínimo sobre la versión vigente; sin adelanto guardado, empieza con el propuesto. */
export function useAdelanto({ vigente, propuesta }: AdelantoConsultado) {
  return useFormularioDeVersion({
    esquema: esquemaDelAdelanto,
    valoresIniciales: { porcentaje: String(vigente?.porcentaje ?? propuesta) },
    guardar: guardarAdelanto,
    version: vigente?.version ?? null,
    mensajes: {
      guardado: "Adelanto guardado. Rige para las reservas nuevas; las ya hechas no cambian.",
      sinCambios: "No había cambios: el adelanto sigue igual.",
    },
  });
}
