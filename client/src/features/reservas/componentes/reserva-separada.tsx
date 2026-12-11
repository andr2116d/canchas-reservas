"use client";

import { useState } from "react";
import { EncabezadoDeLaReserva } from "@/compartido/reservas/encabezado-de-la-reserva";
import { useCuentaRegresiva } from "../hooks/use-cuenta-regresiva";
import type { MiReserva } from "../servicios/reservas";
import { CambioDeCancha } from "./cambio-de-cancha";
import { CargoPorMaterial } from "./cargo-por-material";
import { EstadoDeLaSeparacion } from "./estado-de-la-separacion";
import { ComprobantesDeLaReserva } from "./comprobantes-de-la-reserva";
import { PagosDeMiReserva } from "./pagos-de-mi-reserva";
import { PlazosDeCancelacion } from "./plazos-de-cancelacion";
import { FichaDelPartido } from "@/compartido/reservas/ficha-del-partido";
import { DetalleDeTurnos } from "./detalle-de-turnos";
import { ReservaConfirmada } from "./confirmada/reserva-confirmada";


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

const VOLVER = { href: "/inicio/mis-reservas", texto: "Mis reservas" };

interface ReservaSeparadaProps {
  reserva: MiReserva;
  direccion?: string | null;
  volver?: { href: string; texto: string };
  sinCredito?: boolean;
  alActualizar?: () => void;
}

/**
 * El detalle de una reserva propia: el turno, si le cambiaron la cancha, los pagos, el material, la
 * regla y su estado. Mientras espera el pago es el paso 3: el pago a lo ancho y el turno al costado.
 */
export function ReservaSeparada({ reserva, direccion = null, volver = VOLVER, sinCredito = false, alActualizar }: ReservaSeparadaProps) {
  const pagaEnLinea = usePagaEnLinea(reserva);
  const restantes = useCuentaRegresiva(pagaEnLinea ? reserva.venceEn : null, reserva.ahora);
  // Mientras se paga, incluso con un cobro por validar, el diseño no cambia: no se pierde lo escrito.
  const pagando = pagaEnLinea && !!restantes;
  const confirmada = reserva.estado === "CONFIRMADA" && !pagando;
  const detalle = (
    <>
      {confirmada ? (
        <ReservaConfirmada reserva={reserva} direccion={direccion} />
      ) : (
        <section aria-label="Tu turno" className="tarjeta-de-la-ficha">
          <FichaDelPartido
            tipo={reserva.cancha.tipo} fecha={reserva.fecha} desde={reserva.desde} hasta={reserva.hasta}
            turnos={reserva.turnos?.length} cancha={reserva.cancha}
          />
          <DetalleDeTurnos turnos={reserva.turnos} />
        </section>
      )}
      {reserva.reubicacion && <CambioDeCancha reubicacion={reserva.reubicacion} cancha={reserva.cancha.nombre} />}
      {reserva.soloConsulta && <p className="rounded-xl bg-tiza p-3 text-cancha">Reserva vinculada. Para hacer un cambio, acude a recepción.</p>}
      <PagosDeMiReserva reserva={reserva} />
      <ComprobantesDeLaReserva codigo={reserva.codigo} pagado={reserva.pagado} />
      {reserva.cargoPorMaterial && <CargoPorMaterial cargo={reserva.cargoPorMaterial} />}
      {/* Mientras se paga, la regla va en el pago, junto a la casilla que la acepta. */}
      {reserva.plazos.length > 0 && !pagando && <PlazosDeCancelacion plazos={reserva.plazos} adelanto={reserva.adelanto} turnos={reserva.turnos} sinCredito={sinCredito} nota="La regla que regía al separarla. Un cambio posterior no la afecta." />}
    </>
  );
  const estado = <EstadoDeLaSeparacion reserva={reserva} restantes={restantes} pagaEnLinea={pagaEnLinea} alActualizar={alActualizar} />;
  return (
    <>
      <EncabezadoDeLaReserva paso={pagando ? 3 : undefined} titulo={pagando ? "Paga y asegura tu turno" : confirmada ? "Nos vemos en la cancha" : "Tu reserva"} volver={volver} />
      <div className="envoltura-del-sitio pb-16">
        {pagando ? (
          <div className="reserva-en-pago">
            {estado}
            <div className="reserva-en-pago__lateral">{detalle}</div>
          </div>
        ) : (
          <div className="confirmar-reserva">
            {detalle}
            {estado}
          </div>
        )}
      </div>
    </>
  );
}
