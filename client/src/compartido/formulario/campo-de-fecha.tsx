"use client";

import { useController, useFormContext } from "react-hook-form";
import { sumarMeses } from "@/compartido/calendario/fechas-del-calendario";
import { SelectorDeFecha, type SelectorDeFechaProps } from "@/compartido/calendario/selector-de-fecha";
import { MensajesDelCampo } from "./campo-de-texto";
import { EtiquetaDeCampo } from "./etiqueta-de-campo";

type Opciones = Pick<SelectorDeFechaProps, "minimo" | "maximo" | "permitidoSegunHoy" | "empezarPorElAnio" | "rango" | "className">;

export interface CampoDeFechaProps extends Opciones {
  nombre: string;
  /** Id del campo; por defecto, su nombre. */
  id?: string;
  etiqueta: string;
  ayuda?: string;
  opcional?: boolean;
}

/** Campo de fecha de un formulario, con su etiqueta, su ayuda y su error, y el calendario de La Previa. */
export function CampoDeFecha({ nombre, id = nombre, etiqueta, ayuda, opcional = false, ...opciones }: CampoDeFechaProps) {
  const { control, formState } = useFormContext();
  const { field } = useController({ name: nombre, control });
  const mensaje = formState.errors[nombre]?.message;
  const error = typeof mensaje === "string" ? mensaje : undefined;
  const idAyuda = `${id}-ayuda`;
  const idError = `${id}-error`;
  const descripcion = [ayuda && idAyuda, error && idError].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <EtiquetaDeCampo htmlFor={id} opcional={opcional}>
        {etiqueta}
      </EtiquetaDeCampo>
      <SelectorDeFecha
        id={id}
        etiqueta={etiqueta}
        valor={(field.value as string | undefined) ?? ""}
        alCambiar={(valor) => {
          field.onChange(valor);
          field.onBlur();
        }}
        opcional={opcional}
        invalido={Boolean(error)}
        descripcion={descripcion || undefined}
        {...opciones}
      />
      <MensajesDelCampo idAyuda={idAyuda} ayuda={ayuda} idError={idError} error={error} />
    </div>
  );
}

/** Desde 1900 hasta el día en que se cumplen 18 años: el calendario abre eligiendo el año. */
const rangoDeNacimiento = (hoy: string) => ({ minimo: "1900-01-01", maximo: sumarMeses(hoy, -18 * 12) });

/** La fecha de nacimiento de una persona mayor de edad, igual en todas las cuentas. */
export function CampoDeFechaDeNacimiento(props: Omit<CampoDeFechaProps, "nombre" | "etiqueta"> & { nombre?: string; etiqueta?: string }) {
  return <CampoDeFecha nombre="fechaNacimiento" etiqueta="Fecha de nacimiento" permitidoSegunHoy={rangoDeNacimiento} empezarPorElAnio {...props} />;
}
