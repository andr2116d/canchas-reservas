"use client";

import { useEffect, useRef } from "react";
import { type ResultadoDelPago, verificarQr } from "../servicios/pago.api";

// Cada cuánto se pregunta si el QR ya se pagó: el server permite 20 preguntas por minuto.
const CADA = 4_000;

/**
 * Mientras un QR espera que se escanee, pregunta cada pocos segundos si ya se pagó. Al resolverse
 * (pagado o vencido) avisa una sola vez con el resultado.
 */
export function useQrPorPagar(codigo: string, esperando: boolean, alResolver: (resultado: ResultadoDelPago | { error: string }) => void) {
  const avisar = useRef(alResolver);
  useEffect(() => {
    avisar.current = alResolver;
  });
  useEffect(() => {
    if (!esperando) return;
    let vigente = true;
    let pendiente = false;
    const preguntar = async () => {
      if (pendiente) return;
      pendiente = true;
      const respuesta = await verificarQr(codigo);
      pendiente = false;
      if (!vigente) return;
      if (respuesta.tipo === "error") return avisar.current({ error: respuesta.mensaje });
      if (!respuesta.resultado.esperaQr) avisar.current(respuesta.resultado);
    };
    const intervalo = setInterval(() => void preguntar(), CADA);
    return () => {
      vigente = false;
      clearInterval(intervalo);
    };
  }, [codigo, esperando]);
}
