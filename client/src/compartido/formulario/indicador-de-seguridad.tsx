"use client";

import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import {
  analizarContrasena,
  type NivelDeSeguridad,
  type SeguridadDeContrasena,
} from "./seguridad-de-contrasena";

const PRESENTACION: Record<NivelDeSeguridad, { texto: string; segmentos: number; color: string }> = {
  debil: { texto: "Débil", segmentos: 1, color: "bg-error" },
  aceptable: { texto: "Aceptable", segmentos: 2, color: "bg-alerta" },
  buena: { texto: "Buena", segmentos: 3, color: "bg-botella/70" },
  "muy-buena": { texto: "Muy buena", segmentos: 4, color: "bg-botella" },
};

/**
 * Analiza la contraseña mientras se escribe, considerando los otros campos del formulario que
 * se indiquen (nombres, correo…). Devuelve `undefined` si todavía no hay contraseña.
 */
function useSeguridadDeContrasena(relacionados: readonly string[]): SeguridadDeContrasena | undefined {
  const { control } = useFormContext();
  const [contrasena, ...datos] = useWatch({ control, name: ["contrasena", ...relacionados] }) as (string | undefined)[];
  const clave = datos.join("\u0000");
  const [seguridad, setSeguridad] = useState<SeguridadDeContrasena>();

  useEffect(() => {
    if (!contrasena) return;
    let vigente = true;
    void analizarContrasena(contrasena, clave ? clave.split("\u0000") : []).then((resultado) => {
      if (vigente) setSeguridad(resultado);
    });
    return () => {
      vigente = false;
    };
  }, [contrasena, clave]);

  return contrasena ? seguridad : undefined;
}

/**
 * Barra de seguridad de la contraseña del campo `contrasena` del formulario: orienta, pero no
 * impide guardarla. `relacionados` son los campos con datos de la persona que no deberían
 * parecerse a la contraseña.
 */
export function IndicadorDeSeguridad({ relacionados = [] }: { relacionados?: readonly string[] }) {
  const seguridad = useSeguridadDeContrasena(relacionados);
  if (!seguridad) return null;
  const { texto, segmentos, color } = PRESENTACION[seguridad.nivel];

  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden="true" className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((segmento) => (
          <span
            key={segmento}
            className={`h-1.5 rounded-full transition-colors ${segmento <= segmentos ? color : "bg-linea"}`}
          />
        ))}
      </div>
      <p role="status" className="text-sm text-grava">
        <span className="font-semibold text-tinta">Seguridad de la contraseña: {texto}</span>
        {seguridad.aviso && <span>. {seguridad.aviso}</span>}
      </p>
    </div>
  );
}
