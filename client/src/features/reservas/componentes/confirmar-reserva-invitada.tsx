"use client";

import { useState } from "react";
import { FichaDelPartido } from "@/compartido/reservas/ficha-del-partido";
import type { TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { useResumenDeReserva } from "../hooks/use-resumen-de-reserva";
import { ventanaDeCheckIn } from "../utilidades/textos-de-la-reserva";
import { AntesDeLlegar } from "./antes-de-llegar";
import { type LocalParaConfirmar, TurnoNoDisponible } from "./confirmar-reserva";
import { DetalleDeTurnos } from "./detalle-de-turnos";
import { FormularioDeReservaInvitada } from "./formulario-de-reserva-invitada";
import { MaterialDelLocal } from "./material-del-local";
import { PlazosDeCancelacion } from "./plazos-de-cancelacion";

interface ConfirmarReservaInvitadaProps {
  turno: TurnoElegido;
  local: LocalParaConfirmar;
  dominio: string;
}

/** Revisión del turno y formulario en dos pasos para separar sin crear cuenta. */
export function ConfirmarReservaInvitada({ turno, local, dominio }: ConfirmarReservaInvitadaProps) {
  const { estado, recargar } = useResumenDeReserva(turno, { invitada: true });
  const [pedidos, setPedidos] = useState<number[]>([]);
  if (estado.tipo === "cargando") return <CargaDeContenido texto="Cargando tu turno…" />;
  if (estado.tipo === "no-disponible") return <TurnoNoDisponible mensaje={estado.mensaje} turno={turno} otrasCanchas={estado.otrasCanchas} />;
  if (estado.tipo !== "listo") return <TurnoNoDisponible mensaje={estado.mensaje} turno={turno} />;
  const { resumen } = estado;
  const alternar = (id: number) => setPedidos((lista) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]));
  const cantidadDeTurnos = resumen.turnos?.length ?? turno.turnos;
  return (
    <div className="confirmar-reserva confirmar-reserva--pase">
      <div className="confirmar-reserva__principal">
        <section aria-label="Tu turno" className="tarjeta-de-la-ficha">
          <FichaDelPartido tipo={resumen.cancha.tipo} fecha={resumen.fecha} desde={resumen.desde} hasta={resumen.hasta} turnos={cantidadDeTurnos} cancha={resumen.cancha} />
          <DetalleDeTurnos turnos={resumen.turnos} />
        </section>
        <PlazosDeCancelacion
          plazos={resumen.plazos}
          adelanto={resumen.adelanto}
          turnos={resumen.turnos}
          sinCredito
          nota="La regla queda guardada con tu reserva: si cancelas, la devolución vuelve al medio con que pagaste."
        />
      </div>
      <div className="confirmar-reserva__lateral">
        <MaterialDelLocal adicionales={resumen.adicionales} pedidos={pedidos} alternar={alternar} />
        <AntesDeLlegar checkIn={ventanaDeCheckIn(resumen.desde, local.llegada, resumen.turnos?.at(-1)?.desde)} direccion={local.direccion} />
        <FormularioDeReservaInvitada
          pedido={{
            canchaId: turno.canchaId,
            fecha: turno.fecha,
            desde: turno.desde,
            ...(cantidadDeTurnos && cantidadDeTurnos > 1 && { turnos: cantidadDeTurnos }),
            precio: resumen.precio,
            adelanto: resumen.adelanto,
            adicionales: pedidos,
          }}
          recargar={recargar}
          dominio={dominio}
          turno={turno}
        />
      </div>
    </div>
  );
}
