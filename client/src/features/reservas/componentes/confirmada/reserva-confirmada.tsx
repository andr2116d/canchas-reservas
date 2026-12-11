import { FichaDelPartido } from "@/compartido/reservas/ficha-del-partido";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MiReserva } from "../../servicios/reservas";
import { mensajeParaElEquipo } from "../../utilidades/mensaje-para-el-equipo";
import { ConvocaATuEquipo } from "./convoca-a-tu-equipo";
import { DetalleDeTurnos } from "../detalle-de-turnos";
import { LoQueSigue } from "./lo-que-sigue";

/** El talón del pase: el código que se muestra en recepción y lo que queda por pagar en el local. */
function Talon({ codigo, saldo }: Pick<MiReserva, "codigo" | "saldo">) {
  return (
    <dl className="pase-confirmado__talon">
      <div><dt>Código</dt><dd className="pase-confirmado__codigo">{codigo}</dd></div>
      <div><dt>En el local</dt><dd>{!saldo || saldo === "0.00" ? "Nada" : enSoles(saldo)}</dd></div>
    </dl>
  );
}

/**
 * Una reserva confirmada por jugar: el pase con su sello, el mensaje para convocar al equipo y lo
 * que sigue hasta el partido. El código del pase es el que se muestra en recepción.
 */
export function ReservaConfirmada({ reserva, direccion }: { reserva: MiReserva; direccion: string | null }) {
  const mensaje = mensajeParaElEquipo({ fecha: reserva.fecha, desde: reserva.desde, cancha: reserva.cancha.nombre, llegada: reserva.llegada.desde, direccion });
  return (
    <>
      <section aria-label="Tu pase" className="pase-confirmado">
        <div className="pase-confirmado__cuerpo">
          <FichaDelPartido
            tipo={reserva.cancha.tipo} fecha={reserva.fecha} desde={reserva.desde} hasta={reserva.hasta}
            turnos={reserva.turnos?.length} cancha={reserva.cancha}
            detalles={reserva.adicionales.map(({ nombre }) => `${nombre} pedido`)}
          >
            <span aria-hidden="true" className="pase-confirmado__sello">Confirmada</span>
          </FichaDelPartido>
          <Talon codigo={reserva.codigo} saldo={reserva.saldo} />
        </div>
        <DetalleDeTurnos turnos={reserva.turnos} />
        <ConvocaATuEquipo mensaje={mensaje} />
      </section>
      <LoQueSigue llegada={reserva.llegada} saldo={reserva.saldo} />
    </>
  );
}
