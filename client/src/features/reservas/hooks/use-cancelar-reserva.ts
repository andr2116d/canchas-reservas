"use client";

import { useState } from "react";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { type EleccionDeDevolucion, leerEleccion } from "@/compartido/reservas/eleccion-de-devolucion";
import { usePrevisionConEleccion } from "@/compartido/reservas/use-prevision-con-eleccion";
import { cancelarReserva, preverCancelacion } from "../servicios/cancelacion.api";
import type { PrevisionDeCancelacion } from "../servicios/reservas";

/**
 * Abre la cancelación con lo que pasaría ahora, deja elegir cómo recibir la devolución (a los medios
 * va marcado si se ofrece) y confirma con el total mostrado; si cambió, muestra el nuevo.
 */
export function useCancelarReserva(codigo: string, alCancelar?: () => void) {
  const avisar = useAvisar();
  const [abierta, setAbierta] = useState(false);
  const { prevision, eleccion, setEleccion, mostrar } = usePrevisionConEleccion<PrevisionDeCancelacion>();
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function abrir() {
    setAbierta(true);
    mostrar(undefined);
    setError(undefined);
    const resultado = await preverCancelacion(codigo);
    if (resultado.tipo === "prevista") mostrar(resultado.prevision);
    else setError(resultado.mensaje);
  }

  async function confirmar() {
    if (!prevision || enviando) return;
    const leida = leerEleccion(prevision, eleccion);
    if ("error" in leida) return setError(leida.error);
    setEnviando(true);
    const resultado = await cancelarReserva(codigo, { ...leida.pedido, totalADevolver: prevision.totalADevolver });
    setEnviando(false);
    if (resultado.tipo === "cancelada") {
      setAbierta(false);
      alCancelar?.();
      return avisar("Reserva cancelada.");
    }
    setError(resultado.mensaje);
    if (resultado.tipo === "cambio") mostrar(resultado.prevision);
  }

  const elegir = (nueva: EleccionDeDevolucion) => {
    setEleccion(nueva);
    setError(undefined);
  };

  return { abierta, prevision, eleccion, error, enviando, abrir, cerrar: () => setAbierta(false), elegir, confirmar };
}
