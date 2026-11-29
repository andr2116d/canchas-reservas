"use client";

import { useFormContext } from "react-hook-form";
import { EtiquetaDeCampo } from "./etiqueta-de-campo";

interface CampoDeSeleccionProps {
  /** Nombre del campo en el formulario. */
  nombre: string;
  /** Id del campo; por defecto, su nombre. */
  id?: string;
  etiqueta: string;
  /** Primera opción, vacía, que invita a elegir. */
  indicacion: string;
  opciones: readonly { valor: string; texto: string }[];
}

const ESTILO =
  "w-full rounded-lg border border-linea bg-papel px-3.5 py-2.5 text-base text-tinta outline-none transition-colors " +
  "focus-visible:border-botella focus-visible:ring-3 focus-visible:ring-botella/25 aria-invalid:border-error";

/** Lista desplegable con su etiqueta y su error, para elegir entre opciones fijas. */
export function CampoDeSeleccion({ nombre, id = nombre, etiqueta, indicacion, opciones }: CampoDeSeleccionProps) {
  const { register, formState } = useFormContext();
  const mensaje = formState.errors[nombre]?.message;
  const error = typeof mensaje === "string" ? mensaje : undefined;
  const idError = `${id}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <EtiquetaDeCampo htmlFor={id}>{etiqueta}</EtiquetaDeCampo>
      <select id={id} required aria-invalid={Boolean(error)} aria-describedby={error ? idError : undefined} className={ESTILO} {...register(nombre)}>
        <option value="">{indicacion}</option>
        {opciones.map(({ valor, texto }) => (
          <option key={valor} value={valor}>{texto}</option>
        ))}
      </select>
      <p id={idError} aria-live="polite" className="text-sm font-medium text-error empty:hidden">{error}</p>
    </div>
  );
}
