"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type ResultadoEnVivo, useConsultaEnVivo } from "@/compartido/disponibilidad/use-consulta-en-vivo";
import type { MapaDelDia } from "../servicios/disponibilidad";
import { consultarMapa } from "../servicios/disponibilidad.api";

/**
 * Mapa de turnos de un día que se actualiza solo: cuando el server avisa un cambio
 * y cuando algo cambia por la hora (empieza un turno o termina un mantenimiento).
 */
export function useMapaDelDia(fechaInicial?: string) {
  // Sin fecha elegida, la del primer mapa (hoy, según el server) queda fija para las consultas que siguen.
  const primerDia = useRef<string | undefined>(undefined);
  const [fechaElegida, setFechaElegida] = useState(fechaInicial);
  const pedir = useCallback(async (senal: AbortSignal): Promise<ResultadoEnVivo<MapaDelDia>> => {
    const resultado = await consultarMapa(fechaElegida ?? primerDia.current, senal);
    return resultado.tipo === "consultado" ? { tipo: "consultado", valor: resultado.mapa } : resultado;
  }, [fechaElegida]);
  const { valor: mapa, cargando, error, conexion, consultar } = useConsultaEnVivo(pedir);

  useEffect(() => {
    if (mapa) primerDia.current ??= mapa.fecha;
  }, [mapa]);

  const elegirFecha = useCallback(
    (nueva: string) => {
      if (nueva === fechaElegida) void consultar();
      else setFechaElegida(nueva);
    },
    [consultar, fechaElegida],
  );

  return { mapa, fechaElegida: fechaElegida ?? mapa?.fecha, cargando, error, conexion, elegirFecha };
}
