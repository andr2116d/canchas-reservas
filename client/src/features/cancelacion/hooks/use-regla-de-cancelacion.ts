"use client";

import { useEffect } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import type { MensajesDeGuardado } from "@/compartido/formulario/mensajes-de-guardado";
import { useFormularioDeVersion } from "@/compartido/formulario/use-formulario-de-version";
import { useReglaEnEdicion } from "../componentes/proveedor-de-la-regla";
import { type DatosDeLaRegla, esquemaDeLaRegla } from "../esquemas/regla.schema";
import { guardarRegla } from "../servicios/cancelacion.api";
import type { ReglaConsultada } from "../servicios/cancelacion";
import { posicionDelRango, rangoNuevo, rangosDelFormulario } from "../utilidades/datos-de-la-regla";

const MENSAJES: MensajesDeGuardado = {
  guardado: "Regla guardada. Rige para las reservas nuevas; las ya hechas conservan la suya.",
  sinCambios: "No había cambios: la regla sigue igual.",
};

/** Comparte con el simulador los rangos en edición, solo si su formato es válido. */
function usePublicarRangos(valores: DatosDeLaRegla) {
  const { publicarRangos } = useReglaEnEdicion();
  const clave = JSON.stringify(valores);
  useEffect(() => {
    const leido = esquemaDeLaRegla.safeParse(JSON.parse(clave));
    publicarRangos(leido.success ? leido.data.rangos : undefined);
  }, [clave, publicarRangos]);
}

/** Edita la regla de cancelación sobre su versión vigente: agrega, quita y ordena rangos, y la guarda. */
export function useReglaDeCancelacion(consultada: ReglaConsultada) {
  const { formulario, enviar, errorGeneral } = useFormularioDeVersion({
    esquema: esquemaDeLaRegla,
    valoresIniciales: { rangos: rangosDelFormulario(consultada) },
    guardar: guardarRegla,
    mensajes: MENSAJES,
    version: consultada.vigente?.version ?? null,
  });
  const { fields, insert, remove } = useFieldArray({ control: formulario.control, name: "rangos" });
  usePublicarRangos(useWatch({ control: formulario.control }) as DatosDeLaRegla);

  return {
    formulario,
    rangos: fields,
    agregar: () => {
      const actuales = formulario.getValues("rangos");
      const nuevo = rangoNuevo(actuales);
      insert(posicionDelRango(actuales, nuevo), nuevo);
    },
    quitar: remove,
    enviar,
    errorGeneral,
  };
}
