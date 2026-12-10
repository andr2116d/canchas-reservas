"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { enviarJson, type RespuestaDeLaApi } from "@/compartido/api/enviar-json";

const API = "/api/vinculaciones-de-reservas";

export type Canal = "WHATSAPP" | "CORREO";
export interface EstadoDeVinculacion {
  estado: "POR_VERIFICAR" | "EN_RECEPCION" | "POR_CODIGO" | "VINCULADA";
  sugerir: boolean;
  usarWhatsapp: boolean;
  usarCorreo: boolean;
  codigoPendiente?: Canal;
}

export function mensajeDelRechazo(respuesta: Exclude<RespuestaDeLaApi<unknown>, { tipo: "aceptado" }>) {
  return respuesta.tipo === "rechazado"
    ? Object.values(respuesta.errores)[0] ?? respuesta.mensaje
    : respuesta.mensaje;
}

export function useVincularReservas() {
  const [estado, fijarEstado] = useState<EstadoDeVinculacion>();
  const [clave, fijarClave] = useState("");
  const [enviando, fijarEnvio] = useState(false);
  const [enviado, fijarEnviado] = useState<Canal>();
  const [error, fijarError] = useState("");
  const ocupado = useRef(false);
  const actuar = useCallback(async <T,>(pedir: () => Promise<RespuestaDeLaApi<T>>, aceptar: (cuerpo: T) => void) => {
    if (ocupado.current) return;
    ocupado.current = true;
    fijarEnvio(true);
    fijarError("");
    try {
      const respuesta = await pedir();
      if (respuesta.tipo === "aceptado") aceptar(respuesta.cuerpo);
      else fijarError(mensajeDelRechazo(respuesta));
    } finally {
      ocupado.current = false;
      fijarEnvio(false);
    }
  }, []);
  const actualizar = useCallback(() => actuar(() => enviarJson<EstadoDeVinculacion>(API, "GET"), (respuesta) => {
    fijarEstado(respuesta);
    fijarEnviado(respuesta.codigoPendiente);
  }), [actuar]);
  useEffect(() => { void actualizar(); }, [actualizar]);
  const abrir = () => actuar(() => enviarJson<{ clave: string }>(`${API}/pedidos`, "POST"), ({ clave }) => fijarClave(clave));
  const enviar = (canal: Canal, contacto: string) =>
    actuar(() => enviarJson(`${API}/codigos`, "POST", { canal, contacto }), () => fijarEnviado(canal));
  const confirmar = (codigo: string) =>
    actuar(() => enviarJson(`${API}/confirmacion`, "POST", { codigo }), () =>
      fijarEstado({ estado: "VINCULADA", usarWhatsapp: false, usarCorreo: false, sugerir: false }));
  return { estado, clave, enviando, enviado, error, actualizar, abrir, enviar, confirmar };
}
