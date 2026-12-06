"use client";

import { useState } from "react";
import { useCuentaRegresiva } from "../hooks/use-cuenta-regresiva";
import type { MiReserva } from "../servicios/reservas";
import { CambioDeCancha } from "./cambio-de-cancha";
import { CargoPorMaterial } from "./cargo-por-material";
import { EstadoDeLaSeparacion } from "./estado-de-la-separacion";
import { ComprobantesDeLaReserva } from "./comprobantes-de-la-reserva";
import { PagosDeMiReserva } from "./pagos-de-mi-reserva";
import { PlazosDeCancelacion } from "./plazos-de-cancelacion";
import { FichaDelPartido } from "@/compartido/reservas/ficha-del-partido";


/**
 * Si se paga en línea: cuando el server lo ofrece y, una vez abierto el pago en esta página, mientras
 * su cobro está en curso, para no perder lo escrito ni la ventana del banco.
 */
function usePagaEnLinea(reserva: MiReserva): boolean {
  const ofrecido = reserva.acciones.includes("PAGAR_ADELANTO");
  const [abierto, setAbierto] = useState(ofrecido);
  if (ofrecido && !abierto) setAbierto(true);
  // Con un pago por validar se muestra igual: si es un QR, ahí sigue para escanearlo.
  return ofrecido || abierto || reserva.estado === "PENDIENTE_DE_VALIDACION";
}

/** El detalle de una reserva propia: el turno, si le cambiaron la cancha, los pagos, el material, la regla y su estado. */
export function ReservaSeparada({ reserva }: { reserva: MiReserva }) {
  const pagaEnLinea = usePagaEnLinea(reserva);
  const restantes = useCuentaRegresiva(pagaEnLinea ? reserva.venceEn : null, reserva.ahora);
  return (
    <div className="confirmar-reserva">
      <section aria-label="Tu turno" className="tarjeta-de-la-ficha">
        <FichaDelPartido tipo={reserva.cancha.tipo} fecha={reserva.fecha} desde={reserva.desde} hasta={reserva.hasta} cancha={reserva.cancha} />
      </section>
      {reserva.reubicacion && <CambioDeCancha reubicacion={reserva.reubicacion} cancha={reserva.cancha.nombre} />}
      <PagosDeMiReserva reserva={reserva} />
      <ComprobantesDeLaReserva codigo={reserva.codigo} pagado={reserva.pagado} />
      {reserva.cargoPorMaterial && <CargoPorMaterial cargo={reserva.cargoPorMaterial} />}
      {reserva.plazos.length > 0 && <PlazosDeCancelacion plazos={reserva.plazos} adelanto={reserva.adelanto} nota="La regla que regía al separarla. Un cambio posterior no la afecta." />}
      <EstadoDeLaSeparacion reserva={reserva} restantes={restantes} pagaEnLinea={pagaEnLinea} />
    </div>
  );
}
