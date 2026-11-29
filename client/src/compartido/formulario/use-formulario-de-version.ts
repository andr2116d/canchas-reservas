"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type DefaultValues, type FieldValues, useForm } from "react-hook-form";
import type { z } from "zod";
import type { ResultadoDeVersion } from "@/compartido/api/guardar-version";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { atenderRechazo } from "./marcar-errores-del-server";
import { type MensajesDeGuardado, mensajeDeGuardado } from "./mensajes-de-guardado";

interface OpcionesDelFormulario<T extends FieldValues> {
  esquema: z.ZodType<T, T>;
  valoresIniciales: DefaultValues<T>;
  guardar: (datos: T) => Promise<ResultadoDeVersion>;
  mensajes: MensajesDeGuardado;
}

/** Edita una regla del local con versiones: guarda, confirma con un aviso flotante y refresca la pantalla. */
export function useFormularioDeVersion<T extends FieldValues>({ esquema, valoresIniciales, guardar, mensajes }: OpcionesDelFormulario<T>) {
  const router = useRouter();
  const avisar = useAvisar();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const formulario = useForm<T>({ resolver: zodResolver(esquema), mode: "onTouched", defaultValues: valoresIniciales });

  const enviar = formulario.handleSubmit(async (datos) => {
    setErrorGeneral(undefined);
    const resultado = await guardar(datos);
    if (resultado.tipo === "guardado") {
      avisar(mensajeDeGuardado(resultado.cambio, mensajes));
      router.refresh();
    } else {
      setErrorGeneral(atenderRechazo(formulario, resultado));
    }
  });

  return { formulario, enviar, errorGeneral };
}
