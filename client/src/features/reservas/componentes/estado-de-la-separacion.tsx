import Link from "next/link";
import { BOTON_PRINCIPAL, TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MiReserva } from "../servicios/reservas";
import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { tiempoRestante } from "../utilidades/textos-de-la-reserva";
import { CancelacionDeLaReserva } from "./cancelacion-de-la-reserva";
import { CancelarReserva } from "./cancelar-reserva";

const TITULO_DEL_ESTADO: Record<MiReserva["estado"], string> = {
  PENDIENTE_DE_PAGO: "Turno separado",
  PENDIENTE_DE_VALIDACION: "Pago por validar",
  CONFIRMADA: "Reserva confirmada",
  EN_JUEGO: "En juego",
  EXPIRADA: "La reserva venció",
  CANCELADA: "Reserva cancelada",
  AUSENTE: "Marcamos tu reserva como ausente",
  FINALIZADA: "Reserva finalizada",
};

function Codigo({ codigo }: { codigo: string }) {
  return (
    <p className="flex flex-col">
      <span className="text-xs font-bold tracking-[0.18em] text-grava uppercase">Código de la reserva</span>
      <span className="font-titular text-5xl leading-none font-black tracking-[0.12em] text-cancha">{codigo}</span>
    </p>
  );
}

function PorPagar({ reserva, restantes }: { reserva: MiReserva; restantes: number }) {
  return (
    <>
      <p className="flex items-baseline justify-between gap-3 rounded-xl bg-capitan/35 px-4 py-3">
        <span className="text-sm font-bold">Queda guardado</span>
        <span role="timer" aria-label="Tiempo que queda" className="font-titular text-4xl leading-none font-black tabular-nums">{tiempoRestante(restantes)}</span>
      </p>
      <p className="text-sm text-grava">
        Si no se paga el adelanto antes de las {horaEnLima(reserva.venceEn ?? reserva.inicio)}, el turno se libera solo y no se cobra nada.
      </p>
      <button type="button" disabled className={`${BOTON_PRINCIPAL} disabled:cursor-not-allowed`}>
        Pagar {enSoles(reserva.adelanto)} de adelanto
      </button>
      <p className="text-xs text-grava">El pago en línea llega pronto.</p>
    </>
  );
}

function Vencida() {
  return (
    <>
      <p>Pasó el tiempo para pagar el adelanto: el turno quedó libre otra vez y no se cobró nada.</p>
      <Link href="/inicio/reservar" className={BOTON_PRINCIPAL}>Reservar otro turno</Link>
    </>
  );
}

function Ausente({ ausencia }: { ausencia: MiReserva["ausencia"] }) {
  const retenido = ausencia && ausencia.retenido !== "0.00" ? `se retuvo el adelanto de ${enSoles(ausencia.retenido)} y ` : "";
  return (
    <>
      <p>{`No te presentaste a este turno: ${retenido}no se cobra nada más.`}</p>
      {ausencia && ausencia.porDevolver !== "0.00" && (
        <p>{`Pagaste ${enSoles(ausencia.porDevolver)} más que el adelanto: te corresponde su devolución, que gestiona administración.`}</p>
      )}
      <p className="text-sm text-grava">
        ¿No estás de acuerdo?{" "}
        <Link href="/libro-de-reclamaciones" className="font-bold text-botella underline underline-offset-4">
          Déjanos tu reclamo en el Libro de Reclamaciones
        </Link>
        .
      </p>
    </>
  );
}

/** El código, en qué está la reserva y, si espera pago, cuánto falta para que se libere el turno. */
export function EstadoDeLaSeparacion({ reserva, restantes }: { reserva: MiReserva; restantes?: number }) {
  const vencida = reserva.estado === "EXPIRADA" || (reserva.estado === "PENDIENTE_DE_PAGO" && restantes === 0);
  return (
    <section aria-labelledby="titulo-estado" className={`${TARJETA} total-de-la-reserva flex flex-col gap-4`}>
      <h2 id="titulo-estado" className="font-titular text-3xl font-black text-cancha">
        {vencida ? TITULO_DEL_ESTADO.EXPIRADA : TITULO_DEL_ESTADO[reserva.estado]}
      </h2>
      <Codigo codigo={reserva.codigo} />
      {vencida && <Vencida />}
      {reserva.estado === "AUSENTE" && <Ausente ausencia={reserva.ausencia} />}
      {reserva.cancelacion && <CancelacionDeLaReserva cancelacion={reserva.cancelacion} />}
      {!vencida && reserva.acciones.includes("PAGAR_ADELANTO") && restantes !== undefined && <PorPagar reserva={reserva} restantes={restantes} />}
      {reserva.acciones.includes("CANCELAR") && <CancelarReserva codigo={reserva.codigo} />}
    </section>
  );
}
