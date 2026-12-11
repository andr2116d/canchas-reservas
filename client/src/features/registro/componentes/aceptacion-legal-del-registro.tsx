"use client";

import { useController, useFormContext } from "react-hook-form";
import type { DatosRegistro } from "../esquemas/registro.schema";
import { VERSION_DE_LOS_DOCUMENTOS } from "@/compartido/legal/version-de-los-documentos";
import { DocumentosDelRegistro } from "./documentos-del-registro";

/** Registra la versión de los documentos solo cuando el jugador marca la casilla. */
export function AceptacionLegalDelRegistro() {
  const { control } = useFormContext<DatosRegistro>();
  const {
    field: { name, ref, onBlur, onChange, value },
    fieldState: { error },
  } = useController({ control, name: "versionLegalAceptada" });

  return (
    <div className="text-sm">
      <div className="overflow-hidden rounded-2xl border border-linea bg-papel">
        <DocumentosDelRegistro />
        <label className="flex min-h-12 cursor-pointer items-start gap-3 border-t border-linea px-4 py-3 text-tinta">
          <input
            type="checkbox"
            name={name}
            ref={ref}
            onBlur={onBlur}
            checked={value === VERSION_DE_LOS_DOCUMENTOS}
            onChange={(evento) => onChange(evento.currentTarget.checked ? VERSION_DE_LOS_DOCUMENTOS : "")}
            required
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "aceptacion-legal-error" : undefined}
            className="mt-0.5 size-5 shrink-0 accent-botella focus-visible:outline-2 focus-visible:outline-botella"
          />
          <span>
            Acepto los términos y condiciones, la política de privacidad y recibir avisos de mis reservas de La Previa por correo y WhatsApp (puedo apagar WhatsApp en Mi cuenta).
            <span aria-hidden="true" className="ml-0.5 text-error">*</span>
          </span>
        </label>
      </div>
      <p id="aceptacion-legal-error" aria-live="polite" className="mt-1.5 font-medium text-error empty:hidden">
        {error?.message}
      </p>
    </div>
  );
}
