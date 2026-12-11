"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { atenderRechazo } from "@/compartido/formulario/marcar-errores-del-server";
import { useAjustarDocumentoAlCambiarTipo } from "@/compartido/formulario/use-ajustar-documento";
import { avisarPrimerIngreso } from "@/compartido/sesion/aviso-de-primer-ingreso";
import { PANELES } from "@/compartido/sesion/destino-de-sesion";
import { destinoConTurno, turnoDeLaDireccion } from "@/compartido/sesion/turno-elegido";
import { type DatosRegistro, esquemaDeRegistro } from "../esquemas/registro.schema";
import { registrarJugador } from "../servicios/registro.api";

const DATOS_INICIALES: DatosRegistro = {
  nombres: "",
  apellidos: "",
  fechaNacimiento: "",
  tipoDocumento: "DNI",
  numeroDocumento: "",
  celular: "",
  correo: "",
  contrasena: "",
  dorsal: "",
  versionLegalAceptada: "",
};

export type PasoDelRegistro = 1 | 2;

/** Lo que se pide en el paso 1, quién juega; el resto va en el paso 2. */
export const CAMPOS_DEL_PASO_1 = ["tipoDocumento", "numeroDocumento", "nombres", "apellidos", "fechaNacimiento", "dorsal"] as const;

const tieneErrorDelPaso1 = (errores: Partial<Record<string, unknown>>) =>
  CAMPOS_DEL_PASO_1.some((campo) => errores[campo]);

/**
 * Estado y envío del registro en dos pasos: valida cada campo mientras se escribe, pasa al paso 2
 * solo con el paso 1 completo y, si algo del paso 1 falla al enviar, vuelve a él. Al registrarse,
 * lleva al inicio del jugador o al turno que eligió.
 */
export function useRegistrarJugador(dominioCorporativo: string) {
  const router = useRouter();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const [paso, setPaso] = useState<PasoDelRegistro>(1);
  const formulario = useForm<DatosRegistro>({
    resolver: zodResolver(esquemaDeRegistro(dominioCorporativo)),
    mode: "onChange",
    defaultValues: DATOS_INICIALES,
  });
  useAjustarDocumentoAlCambiarTipo(formulario);

  /** Pasa al paso 2 si el paso 1 está completo y su DNI no tiene ya una cuenta (`bloqueado`). */
  const continuar = async (bloqueado: boolean) => {
    if (bloqueado) return formulario.setFocus("numeroDocumento");
    if (await formulario.trigger(CAMPOS_DEL_PASO_1, { shouldFocus: true })) setPaso(2);
  };

  const enviarRegistro = formulario.handleSubmit(
    async (datos) => {
      setErrorGeneral(undefined);
      const resultado = await registrarJugador(datos);
      if (resultado.tipo === "registrado") {
        avisarPrimerIngreso();
        router.replace(destinoConTurno(PANELES.JUGADOR, turnoDeLaDireccion()));
        return;
      }
      setErrorGeneral(atenderRechazo(formulario, resultado));
      if (resultado.tipo === "datos-rechazados" && tieneErrorDelPaso1(resultado.errores)) setPaso(1);
    },
    (errores) => tieneErrorDelPaso1(errores) && setPaso(1),
  );

  return { formulario, enviarRegistro, errorGeneral, paso, continuar, atras: () => setPaso(1) };
}
