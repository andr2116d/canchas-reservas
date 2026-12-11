"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { type BaseSyntheticEvent, useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useBorrador } from "@/compartido/horario/borrador";
import type { HorarioConsultado } from "@/compartido/horario/horario";
import { atenderRechazo, marcarErroresDelServer } from "@/compartido/formulario/marcar-errores-del-server";
import { comoRechazo, useVersionLeida } from "@/compartido/formulario/use-formulario-de-version";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { type MensajesDeGuardado, mensajeDeGuardado } from "@/compartido/formulario/mensajes-de-guardado";
import { type DatosDelFormularioDeHorario, esquemaDeHorario } from "../esquemas/horario.schema";
import { guardarHorario, type ReservaFueraDeHorario, type ResultadoDeGuardado } from "../servicios/horario.api";
import { datosParaGuardar, ubicarErrores, valoresDelFormulario } from "../utilidades/datos-del-horario";

const MENSAJES: MensajesDeGuardado = {
  guardado: "Horario guardado. Rige para las reservas nuevas; las ya hechas no cambian.",
  sinCambios: "No había cambios: el horario sigue igual.",
};

/** Comparte con la vista previa el horario que se está editando, solo si es válido. */
function usePublicarHorario(valores: DatosDelFormularioDeHorario) {
  const { publicarHorario } = useBorrador();
  const clave = JSON.stringify(valores);
  useEffect(() => {
    const leido = esquemaDeHorario.safeParse(JSON.parse(clave));
    publicarHorario(leido.success ? datosParaGuardar(leido.data) : undefined);
  }, [clave, publicarHorario]);
}

/**
 * Edita el horario de la semana sobre su versión vigente y refresca la pantalla al guardar. Si
 * deja reservas fuera, las muestra y espera a que se revise o se confirme guardarlo igual; si
 * otra persona lo cambió, lo dice y el siguiente intento va sobre la versión nueva.
 */
export function useHorario(consultado: HorarioConsultado) {
  const router = useRouter();
  const avisar = useAvisar();
  const [errorGeneral, setErrorGeneral] = useState<string>();
  // Lo que se quiso guardar y las reservas que deja fuera, mientras se decide.
  const [porConfirmar, setPorConfirmar] = useState<{ valores: DatosDelFormularioDeHorario; reservas: readonly ReservaFueraDeHorario[] }>();
  const [confirmando, setConfirmando] = useState(false);
  const versionLeida = useVersionLeida(consultado.vigente?.version ?? null);
  const enviando = useRef(false);
  const formulario = useForm<DatosDelFormularioDeHorario>({
    resolver: zodResolver(esquemaDeHorario),
    mode: "onTouched",
    defaultValues: valoresDelFormulario(consultado),
  });
  usePublicarHorario(useWatch({ control: formulario.control }) as DatosDelFormularioDeHorario);

  function atender(valores: DatosDelFormularioDeHorario, resultado: ResultadoDeGuardado) {
    setPorConfirmar(resultado.tipo === "reservas-fuera" ? { valores, reservas: resultado.reservas } : undefined);
    if (resultado.tipo === "guardado" || resultado.tipo === "cambio-mientras-se-editaba") {
      versionLeida.poner(resultado.version);
      router.refresh();
    }
    if (resultado.tipo === "guardado") avisar(mensajeDeGuardado(resultado.cambio, MENSAJES));
    else if (resultado.tipo === "cambio-mientras-se-editaba") setErrorGeneral(atenderRechazo(formulario, comoRechazo(resultado)));
    else if (resultado.tipo === "datos-rechazados") marcarErroresDelServer(formulario, ubicarErrores(resultado.errores, valores));
    else if (resultado.tipo === "error") setErrorGeneral(resultado.mensaje);
  }

  // Un guardado a la vez: el botón se desactiva recién al volver a dibujarse.
  async function guardar(valores: DatosDelFormularioDeHorario, confirmar: boolean) {
    if (enviando.current) return;
    enviando.current = true;
    setErrorGeneral(undefined);
    const resultado = await guardarHorario(datosParaGuardar(valores), versionLeida.leer(), confirmar).finally(() => {
      enviando.current = false;
    });
    atender(valores, resultado);
  }

  // La validación corre al enviar, no al dibujar: así las refs solo se leen en el evento.
  const enviar = (evento?: BaseSyntheticEvent) => formulario.handleSubmit((valores) => guardar(valores, false))(evento);
  async function guardarIgual() {
    if (!porConfirmar || confirmando) return;
    setConfirmando(true);
    await guardar(porConfirmar.valores, true);
    setConfirmando(false);
  }

  return { formulario, enviar, errorGeneral, reservasFuera: porConfirmar?.reservas, confirmando, guardarIgual, revisar: () => setPorConfirmar(undefined) };
}
