"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormaDeDevolucion } from "@/compartido/reservas/cancelacion";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { cancelarEnRecepcion, preverEnRecepcion } from "../servicios/cancelaciones.api";
import type { MotivoDeCancelacion, PrevisionEnRecepcion } from "../servicios/cancelaciones";

const ELEGIR_FORMA = "Elige cómo recibe el cliente la devolución.";

/**
 * La cancelación desde recepción: con cada motivo pide lo que pasaría, deja escribir qué falló y
 * elegir dinero o crédito, y confirma con lo que se mostró. Al cancelar avisa y vuelve.
 */
export function useCancelarEnRecepcion(codigo: string, motivoInicial: MotivoDeCancelacion, volverA: string) {
  const avisar = useAvisar();
  const router = useRouter();
  const [motivo, setMotivo] = useState(motivoInicial);
  const [prevision, setPrevision] = useState<PrevisionEnRecepcion>();
  const [descripcion, setDescripcion] = useState("");
  const [forma, setForma] = useState<FormaDeDevolucion>();
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    void preverEnRecepcion(codigo, motivo).then((resultado) => {
      if (!vigente) return;
      if (resultado.tipo === "prevista") setPrevision(resultado.prevision);
      else setError(resultado.mensaje);
    });
    return () => {
      vigente = false;
    };
  }, [codigo, motivo]);

  function elegirMotivo(nuevo: MotivoDeCancelacion) {
    setMotivo(nuevo);
    setError(undefined);
    setForma(undefined);
    setErrores({});
  }

  async function confirmar() {
    if (!prevision || enviando) return;
    const unica = prevision.formas.length === 1 ? prevision.formas[0] : undefined;
    const elegida = forma ?? unica;
    if (prevision.formas.length > 1 && !elegida) return setErrores({ forma: ELEGIR_FORMA });
    setEnviando(true);
    const porFalla = motivo === "FALLA_DEL_LOCAL";
    const resultado = await cancelarEnRecepcion(codigo, { motivo, ...(porFalla && { descripcion }), ...(elegida && { forma: elegida }), totalADevolver: prevision.totalADevolver });
    setEnviando(false);
    if (resultado.tipo === "cancelada") {
      avisar("Reserva cancelada.");
      return router.push(volverA);
    }
    if (resultado.tipo === "rechazada") return setErrores(resultado.errores);
    setError(resultado.mensaje);
    if (resultado.tipo === "cambio") setPrevision(resultado.prevision);
  }

  return { motivo, prevision, descripcion, forma, errores, error, enviando, elegirMotivo, setDescripcion, elegirForma: setForma, confirmar };
}
