"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { type EleccionDeDevolucion, leerEleccion } from "@/compartido/reservas/eleccion-de-devolucion";
import { usePrevisionConEleccion } from "@/compartido/reservas/use-prevision-con-eleccion";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { cancelarEnRecepcion, preverEnRecepcion } from "../servicios/cancelaciones.api";
import type { MotivoDeCancelacion, PrevisionEnRecepcion } from "../servicios/cancelaciones";

/** Pide lo que pasaría con cada motivo; si llega tarde, el motivo ya cambió y se descarta. */
function usePrevisionDelMotivo(
  codigo: string,
  motivo: MotivoDeCancelacion,
  mostrar: (prevision: PrevisionEnRecepcion) => void,
  alFallar: (mensaje: string) => void,
) {
  useEffect(() => {
    let vigente = true;
    void preverEnRecepcion(codigo, motivo).then((resultado) => {
      if (!vigente) return;
      if (resultado.tipo === "prevista") mostrar(resultado.prevision);
      else alFallar(resultado.mensaje);
    });
    return () => {
      vigente = false;
    };
  }, [codigo, motivo, mostrar, alFallar]);
}

/**
 * La cancelación desde recepción: con cada motivo pide lo que pasaría, deja escribir qué falló y
 * elegir cómo recibe el cliente la devolución, y confirma con lo que se mostró. Al cancelar avisa y vuelve.
 */
export function useCancelarEnRecepcion(codigo: string, motivoInicial: MotivoDeCancelacion, volverA: string) {
  const avisar = useAvisar();
  const router = useRouter();
  const [motivo, setMotivo] = useState(motivoInicial);
  const [descripcion, setDescripcion] = useState("");
  const { prevision, eleccion, setEleccion, mostrar } = usePrevisionConEleccion<PrevisionEnRecepcion>();
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  usePrevisionDelMotivo(codigo, motivo, mostrar, setError);

  function elegirMotivo(nuevo: MotivoDeCancelacion) {
    setMotivo(nuevo);
    setError(undefined);
    setEleccion({});
    setErrores({});
  }

  function elegirForma(nueva: EleccionDeDevolucion) {
    setEleccion(nueva);
    setErrores({});
  }

  async function confirmar() {
    if (!prevision || enviando) return;
    const leida = leerEleccion(prevision, eleccion);
    if ("error" in leida) return setErrores({ forma: leida.error });
    setEnviando(true);
    const porFalla = motivo === "FALLA_DEL_LOCAL";
    const resultado = await cancelarEnRecepcion(codigo, { motivo, ...(porFalla && { descripcion }), ...leida.pedido, totalADevolver: prevision.totalADevolver });
    setEnviando(false);
    if (resultado.tipo === "cancelada") {
      avisar("Reserva cancelada.");
      return router.push(volverA);
    }
    if (resultado.tipo === "rechazada") return setErrores(resultado.errores);
    setError(resultado.mensaje);
    if (resultado.tipo === "cambio") mostrar(resultado.prevision);
  }

  return { motivo, prevision, descripcion, eleccion, errores, error, enviando, elegirMotivo, setDescripcion, elegirForma, confirmar };
}
