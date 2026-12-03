"use client";

import { type FormEvent, useRef, useState } from "react";
import { pedirRecuperacion } from "../servicios/recuperacion.api";

/** Pide el enlace con el correo escrito y guarda el mensaje que responde el server, igual para todos. */
export function usePedirRecuperacion() {
  const bloqueado = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string>();
  const [respuesta, setRespuesta] = useState<string>();

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (bloqueado.current) return;
    const correo = String(new FormData(evento.currentTarget).get("correo")).trim();
    bloqueado.current = true;
    setEnviando(true);
    setError(undefined);
    const resultado = await pedirRecuperacion(correo);
    if (resultado.tipo === "recibido") setRespuesta(resultado.mensaje);
    else setError(resultado.mensaje);
    setEnviando(false);
    bloqueado.current = false;
  }

  return { enviar, enviando, error, respuesta };
}
