"use client";

import { useState } from "react";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { useAvisar } from "@/compartido/ui/avisos-flotantes";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { TarjetaFlotante } from "@/compartido/ui/tarjeta-flotante";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { habilitarCredito } from "../../servicios/cancelaciones.api";
import type { CompensacionPendiente } from "../../servicios/cancelaciones";

interface HabilitarCreditoProps {
  compensacion: CompensacionPendiente;
  abierta: boolean;
  alCerrar: () => void;
  alHabilitar: () => void;
}

/** Confirmar el crédito de una compensación: a favor del cliente, una sola vez y sin vencimiento. */
export function HabilitarCredito({ compensacion, abierta, alCerrar, alHabilitar }: HabilitarCreditoProps) {
  const avisar = useAvisar();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string>();
  async function habilitar() {
    setEnviando(true);
    const respuesta = await habilitarCredito(compensacion.codigo);
    setEnviando(false);
    if (respuesta.tipo !== "aceptado") return setError(respuesta.mensaje);
    avisar("Crédito habilitado.");
    alHabilitar();
  }
  return (
    <TarjetaFlotante titulo={`Crédito de la reserva ${compensacion.codigo}`} abierta={abierta} alCerrar={alCerrar}>
      <div className="flex flex-col gap-4">
        <p>{`${compensacion.cliente.nombre} tendrá ${enSoles(compensacion.importe)} de crédito para su próxima reserva. No vence.`}</p>
        <ErrorGeneral mensaje={error} />
        <button type="button" onClick={() => void habilitar()} disabled={enviando} className={`${BOTON_PRINCIPAL} self-start`}>
          <TextoDeEnvio enviando={enviando} texto="Habilitar crédito" textoAlEnviar="Habilitando…" />
        </button>
      </div>
    </TarjetaFlotante>
  );
}
