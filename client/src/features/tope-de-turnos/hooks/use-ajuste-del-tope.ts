"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { type BaseSyntheticEvent, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { atenderRechazo, marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import { mensajeDeGuardado } from "@/compartido/formulario/mensajes-de-guardado";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { esquemaDelTope, type DatosDelTope } from "../esquemas/tope-de-turnos.schema";
import { guardarTope } from "../servicios/tope-de-turnos.api";
import type { TopeConsultado } from "../servicios/tope-de-turnos";

const MENSAJES = {
  guardado: "Turnos guardados. Rigen para las reservas nuevas; las ya hechas no cambian.",
  sinCambios: "No había cambios: los turnos siguen igual.",
};

/**
 * Edita el tope sobre la versión que se leyó. Si otra persona lo cambió, lo dice junto al campo,
 * conserva lo escrito y el siguiente intento se guarda sobre la versión nueva.
 */
export function useAjusteDelTope(consultado: TopeConsultado) {
  const router = useRouter();
  const avisar = useAvisar();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const versionLeida = useRef(consultado.version);
  const formulario = useForm<DatosDelTope>({ resolver: zodResolver(esquemaDelTope), mode: "onTouched", defaultValues: { turnos: String(consultado.turnos) } });

  // Al refrescar la página llega la versión vigente: es la base del próximo guardado.
  useEffect(() => {
    versionLeida.current = consultado.version;
  }, [consultado.version]);

  // Un guardado a la vez: el botón se desactiva recién al volver a dibujarse.
  const enviando = useRef(false);

  async function guardar({ turnos }: DatosDelTope) {
    if (enviando.current) return;
    enviando.current = true;
    setErrorGeneral(undefined);
    const resultado = await guardarTope({ turnos, versionLeida: versionLeida.current }).finally(() => {
      enviando.current = false;
    });
    if (resultado.tipo === "guardado" || resultado.tipo === "cambio-mientras-se-editaba") {
      versionLeida.current = resultado.version;
      router.refresh();
    }
    if (resultado.tipo === "guardado") avisar(mensajeDeGuardado(resultado.cambio, MENSAJES));
    else if (resultado.tipo === "cambio-mientras-se-editaba") marcarErroresDelServer(formulario, resultado.errores);
    else setErrorGeneral(atenderRechazo(formulario, resultado));
  }

  // La validación corre al enviar, no al dibujar: así las refs solo se leen en el evento.
  const enviar = (evento?: BaseSyntheticEvent) => formulario.handleSubmit(guardar)(evento);

  return { formulario, enviar, errorGeneral };
}
