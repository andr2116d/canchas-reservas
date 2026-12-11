"use client";

import { useEffect } from "react";
import { useWatch } from "react-hook-form";
import { useBorrador } from "@/compartido/horario/borrador";
import type { MensajesDeGuardado } from "@/compartido/formulario/mensajes-de-guardado";
import { useFormularioDeVersion } from "@/compartido/formulario/use-formulario-de-version";
import { type DatosDeTarifa, esquemaDeTarifa } from "../esquemas/tarifa.schema";
import { guardarTarifa } from "../servicios/tarifas.api";
import type { TarifaDelTipo } from "../servicios/tarifas";

const MENSAJES: MensajesDeGuardado = {
  guardado: "Tarifa guardada. Rige para las reservas nuevas; las ya hechas mantienen su precio.",
  sinCambios: "No había cambios: la tarifa sigue igual.",
};

function valoresIniciales({ vigente }: TarifaDelTipo): DatosDeTarifa {
  return {
    precioDia: vigente?.precioDia ?? "",
    precioNoche: vigente?.precioNoche ?? "",
    duracionDelTurno: vigente?.duracionDelTurnoHoras.toString() ?? "",
    ofreceTurnoCorto: vigente?.ofreceTurnoCorto ?? false,
  };
}

/** Comparte con la vista previa la tarifa que se está editando, solo si sus datos son válidos. */
function usePublicarTarifa(tipo: string, valores: DatosDeTarifa) {
  const { publicarTarifa } = useBorrador();
  const clave = JSON.stringify(valores);
  useEffect(() => {
    const leidos = esquemaDeTarifa.safeParse(JSON.parse(clave));
    publicarTarifa(tipo, leidos.success ? { tipo, ...leidos.data } : undefined);
  }, [clave, tipo, publicarTarifa]);
}

/** Edita la tarifa de un tipo de cancha sobre su versión vigente y comparte lo escrito con la vista previa. */
export function useTarifa(tarifa: TarifaDelTipo) {
  const edicion = useFormularioDeVersion({
    esquema: esquemaDeTarifa,
    valoresIniciales: valoresIniciales(tarifa),
    guardar: (datos, versionLeida) => guardarTarifa(tarifa.tipo, datos, versionLeida),
    mensajes: MENSAJES,
    version: tarifa.vigente?.version ?? null,
  });
  usePublicarTarifa(tarifa.tipo, useWatch({ control: edicion.formulario.control }) as DatosDeTarifa);
  return edicion;
}
