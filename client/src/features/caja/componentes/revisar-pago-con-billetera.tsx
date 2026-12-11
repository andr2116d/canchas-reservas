"use client";

import { useState, type FormEvent } from "react";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { TarjetaFlotante } from "@/compartido/ui/tarjeta-flotante";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { guardarRevision, type DecisionDeRevision, type PagoConBilletera } from "../pagos-digitales.api";

const DECISIONES = [
  { estado: "VERIFICADO", texto: "Verificado" },
  { estado: "OBSERVADO", texto: "Observado" },
] as const;

/** Guarda la revisión del abono contra los movimientos de la cuenta del local. */
export function RevisarPagoConBilletera({ pago, cerrar, alGuardar }: {
  pago: PagoConBilletera; cerrar: () => void; alGuardar: () => void;
}) {
  const [decision, decidir] = useState<DecisionDeRevision | "">("");
  const [observacion, escribir] = useState("");
  const [error, fijarError] = useState("");
  const [enviando, fijarEnviando] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    if (!decision) return fijarError("Elige el resultado de la revisión.");
    const motivo = observacion.trim();
    if (decision === "OBSERVADO" && motivo.length < 3) return fijarError("Indica por qué observas este pago.");
    fijarError("");
    fijarEnviando(true);
    const respuesta = await guardarRevision(pago.id, decision, decision === "OBSERVADO" ? motivo : "");
    fijarEnviando(false);
    if (respuesta.tipo === "aceptado") alGuardar();
    else fijarError(respuesta.tipo === "rechazado" ? respuesta.errores.observacion ?? respuesta.mensaje : respuesta.mensaje);
  }

  return (
    <TarjetaFlotante titulo={`Revisar pago · ${pago.codigoReserva}`} abierta alCerrar={enviando ? () => {} : cerrar}>
      <form noValidate onSubmit={enviar} className="grid gap-4">
        <p className="text-sm text-grava">Compara el importe y el número de operación con los movimientos de la cuenta del local.</p>
        <fieldset disabled={enviando} className="grid gap-2">
          <legend className="mb-2 font-semibold">Resultado de la revisión</legend>
          {DECISIONES.map(({ estado, texto }) => (
            <label key={estado} className="flex min-h-11 items-center gap-2">
              <input type="radio" name="decision" checked={decision === estado} onChange={() => decidir(estado)} />{texto}
            </label>
          ))}
          {decision === "OBSERVADO" && (
            <label className="grid gap-1 text-sm font-semibold">Motivo de la observación
              <textarea value={observacion} onChange={(e) => escribir(e.target.value)} maxLength={300} required
                className="min-h-24 rounded-xl border border-linea bg-papel p-3 text-base font-normal focus-visible:outline-botella" />
            </label>
          )}
        </fieldset>
        <ErrorGeneral mensaje={error} />
        <div className="flex flex-wrap gap-2">
          <button className={BOTON_PRINCIPAL} disabled={enviando}><TextoDeEnvio texto="Guardar revisión" textoAlEnviar="Guardando…" enviando={enviando} /></button>
          <button type="button" className={BOTON_SECUNDARIO} disabled={enviando} onClick={cerrar}>Cancelar</button>
        </div>
      </form>
    </TarjetaFlotante>
  );
}
