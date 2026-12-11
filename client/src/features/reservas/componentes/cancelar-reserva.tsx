"use client";

import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { TarjetaFlotante } from "@/compartido/ui/tarjeta-flotante";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { useCancelarReserva } from "../hooks/use-cancelar-reserva";
import { DesgloseDeCancelacion } from "@/compartido/reservas/desglose-de-cancelacion";

/** «Cancelar reserva» y, en una tarjeta flotante, qué pasará con lo pagado antes de confirmar. */
export function CancelarReserva({ codigo, alCancelar }: { codigo: string; alCancelar?: () => void }) {
  const cancelacion = useCancelarReserva(codigo, alCancelar);
  const { prevision, error, enviando } = cancelacion;
  return (
    <>
      <button type="button" onClick={() => void cancelacion.abrir()} className={BOTON_SECUNDARIO}>
        Cancelar reserva
      </button>
      <TarjetaFlotante titulo={`Cancelar la reserva ${codigo}`} abierta={cancelacion.abierta} alCerrar={cancelacion.cerrar}>
        <div className="flex flex-col gap-4">
          {prevision ? (
            <DesgloseDeCancelacion prevision={prevision} eleccion={cancelacion.eleccion} alElegir={cancelacion.elegir} />
          ) : (
            !error && <CargaDeContenido texto="Calculando lo que se devuelve…" />
          )}
          <p role="alert" className="text-sm font-semibold text-error empty:hidden">{error}</p>
          <div className="flex flex-wrap gap-3">
            {prevision && (
              <button type="button" onClick={() => void cancelacion.confirmar()} disabled={enviando} className={BOTON_PRINCIPAL}>
                <TextoDeEnvio enviando={enviando} texto="Confirmar cancelación" textoAlEnviar="Cancelando…" />
              </button>
            )}
            <button type="button" onClick={cancelacion.cerrar} className={BOTON_SECUNDARIO}>
              Volver
            </button>
          </div>
        </div>
      </TarjetaFlotante>
    </>
  );
}
