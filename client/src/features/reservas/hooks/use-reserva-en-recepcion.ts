"use client";

import { useCallback } from "react";
import { useConsulta } from "@/compartido/api/use-consulta";
import type { TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { consultarResumenDeRecepcion } from "../servicios/recepcion.api";

/** El resumen del turno elegido para el cliente; `volverAConsultar` lo pide otra vez. */
export function useResumenDeRecepcion({ canchaId, fecha, desde, turnos }: TurnoElegido, clienteId: number) {
  const consultar = useCallback(
    (senal: AbortSignal) => consultarResumenDeRecepcion(turnos ? { canchaId, fecha, desde, turnos } : { canchaId, fecha, desde }, clienteId, senal),
    [canchaId, fecha, desde, turnos, clienteId],
  );
  const { respuesta, recargar } = useConsulta(consultar, true);
  return { resultado: respuesta, volverAConsultar: recargar };
}
