"use client";

import { useState } from "react";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { cancelarReserva, preverCancelacion } from "../servicios/cancelacion.api";
import type { FormaDeDevolucion, PrevisionDeCancelacion } from "../servicios/reservas";

const ELEGIR_FORMA = "Elige cómo recibir la devolución.";

/**
 * Abre la cancelación con lo que pasaría ahora, deja elegir dinero o crédito si el rango lo
 * ofrece y confirma con el total mostrado; si cambió, muestra el nuevo para confirmar otra vez.
 */
export function useCancelarReserva(codigo: string) {
  const avisar = useAvisar();
  const [abierta, setAbierta] = useState(false);
  const [prevision, setPrevision] = useState<PrevisionDeCancelacion>();
  const [forma, setForma] = useState<FormaDeDevolucion>();
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function abrir() {
    setAbierta(true);
    setPrevision(undefined);
    setError(undefined);
    setForma(undefined);
    const resultado = await preverCancelacion(codigo);
    if (resultado.tipo === "prevista") setPrevision(resultado.prevision);
    else setError(resultado.mensaje);
  }

  async function confirmar() {
    if (!prevision || enviando) return;
    const unica = prevision.formas.length === 1 ? prevision.formas[0] : undefined;
    const elegida = forma ?? unica;
    if (prevision.formas.length > 1 && !elegida) return setError(ELEGIR_FORMA);
    setEnviando(true);
    const resultado = await cancelarReserva(codigo, { ...(elegida && { forma: elegida }), totalADevolver: prevision.totalADevolver });
    setEnviando(false);
    if (resultado.tipo === "cancelada") {
      setAbierta(false);
      return avisar("Reserva cancelada.");
    }
    setError(resultado.mensaje);
    if (resultado.tipo === "cambio") {
      setPrevision(resultado.prevision);
      setForma(undefined);
    }
  }

  const elegir = (nueva: FormaDeDevolucion) => {
    setForma(nueva);
    setError(undefined);
  };

  return { abierta, prevision, forma, error, enviando, abrir, cerrar: () => setAbierta(false), elegir, confirmar };
}
