"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { type BaseSyntheticEvent, useEffect, useRef, useState } from "react";
import { type DefaultValues, type FieldValues, useForm } from "react-hook-form";
import type { z } from "zod";
import type { ResultadoDeVersion } from "@/compartido/api/guardar-version";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { atenderRechazo } from "./marcar-errores-del-server";
import { type MensajesDeGuardado, mensajeDeGuardado } from "./mensajes-de-guardado";

interface OpcionesDelFormulario<T extends FieldValues> {
  esquema: z.ZodType<T, T>;
  valoresIniciales: DefaultValues<T>;
  /** Guarda sobre la versión que se leyó (vacía si no había una guardada). */
  guardar: (datos: T, versionLeida: number | null) => Promise<ResultadoDeVersion>;
  mensajes: MensajesDeGuardado;
  /** La versión vigente que trajo la página; al refrescar llega la nueva. */
  version?: number | null;
}

/**
 * Edita una regla del local con versiones: guarda sobre la versión leída, confirma con un aviso
 * flotante y refresca. Si otra persona la cambió, lo dice, conserva lo escrito y el siguiente
 * intento se guarda sobre la versión nueva. Un guardado a la vez.
 */
export function useFormularioDeVersion<T extends FieldValues>({ esquema, valoresIniciales, guardar, mensajes, version = null }: OpcionesDelFormulario<T>) {
  const router = useRouter();
  const avisar = useAvisar();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const formulario = useForm<T>({ resolver: zodResolver(esquema), mode: "onTouched", defaultValues: valoresIniciales });
  const versionLeida = useVersionLeida(version);
  const enviando = useRef(false);

  async function alEnviar(datos: T) {
    if (enviando.current) return;
    enviando.current = true;
    setErrorGeneral(undefined);
    const resultado = await guardar(datos, versionLeida.leer()).finally(() => {
      enviando.current = false;
    });
    if (resultado.tipo === "guardado" || resultado.tipo === "cambio-mientras-se-editaba") {
      versionLeida.poner(resultado.version);
      router.refresh();
    }
    if (resultado.tipo === "guardado") avisar(mensajeDeGuardado(resultado.cambio, mensajes));
    else if (resultado.tipo === "cambio-mientras-se-editaba") setErrorGeneral(atenderRechazo(formulario, comoRechazo(resultado)));
    else setErrorGeneral(atenderRechazo(formulario, resultado));
  }

  // La validación corre al enviar, no al dibujar: así las refs solo se leen en el evento.
  const enviar = (evento?: BaseSyntheticEvent) => formulario.handleSubmit(alEnviar)(evento);

  return { formulario, enviar, errorGeneral };
}

/** La versión sobre la que se guarda: la que trajo la página y, tras guardar o chocar, la nueva. */
export function useVersionLeida(version: number | null) {
  const versionLeida = useRef(version);
  useEffect(() => {
    versionLeida.current = version;
  }, [version]);
  return {
    leer: () => versionLeida.current,
    poner: (nueva: number | null) => {
      versionLeida.current = nueva;
    },
  };
}

/** Un conflicto se marca en sus campos o, si no tiene campo propio, como mensaje general. */
export function comoRechazo({ mensaje, errores }: { mensaje: string; errores: Record<string, string> }) {
  return Object.keys(errores).length > 0 ? ({ tipo: "datos-rechazados", errores } as const) : ({ tipo: "error", mensaje } as const);
}
