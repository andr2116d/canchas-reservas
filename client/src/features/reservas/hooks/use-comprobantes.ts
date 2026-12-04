"use client";

import { useEffect, useState } from "react";
import { type ComprobanteDeLaReserva, listarComprobantes } from "../servicios/comprobantes.api";

// Se emiten pocos segundos después de confirmarse cada pago: se pregunta un rato, sin insistir.
const CADA = 5_000;
const VECES = 12;

/**
 * Los comprobantes de la reserva. Se piden de nuevo cuando cambia lo pagado; mientras falte el de
 * un pago o alguno siga enviándose a SUNAT, se vuelve a preguntar unas veces.
 */
export function useComprobantes(codigo: string, pagado: string) {
  const [comprobantes, setComprobantes] = useState<ComprobanteDeLaReserva[]>([]);
  useEffect(() => {
    let vigente = true;
    let veces = 0;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const pedir = async () => {
      const lista = await listarComprobantes(codigo);
      if (!vigente) return;
      setComprobantes(lista);
      const falta = (lista.length === 0 && pagado !== "0.00") || lista.some(({ estado }) => estado === "POR_ENVIAR");
      if (falta && ++veces < VECES) espera = setTimeout(() => void pedir(), CADA);
    };
    void pedir();
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [codigo, pagado]);
  return comprobantes;
}
