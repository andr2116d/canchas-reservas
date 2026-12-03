import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MiReserva } from "../servicios/reservas";
import { momentoDelLocal } from "../utilidades/textos-de-la-reserva";

type Cancelacion = NonNullable<MiReserva["cancelacion"]>;

type Compensacion = NonNullable<Cancelacion["compensacion"]>;

const FORMA: Record<Compensacion["forma"], string> = { DINERO: "Devolución en dinero", CREDITO: "Crédito para otra reserva" };

/** Cómo va la compensación, dicho para el jugador. */
function avance({ forma, entregado, pendiente, estado }: Compensacion): string {
  if (estado === "HABILITADO") return "Habilitado: úsalo al pagar tu próxima reserva.";
  if (estado === "ENTREGADA") return "Entregada.";
  if (estado === "PARCIAL") return `Entregado ${enSoles(entregado)}; falta ${enSoles(pendiente)}.`;
  return forma === "CREDITO" ? "Pendiente: lo habilita recepción." : "Pendiente: la entrega recepción.";
}

function textoDeLaCompensacion({ compensacion, retenido }: Cancelacion): string {
  if (compensacion) return `${FORMA[compensacion.forma]}: ${enSoles(compensacion.importe)} · ${avance(compensacion)}`;
  if (retenido === "0.00") return "No había nada pagado: no hay nada que devolver.";
  return `No hay nada que devolver: se retuvo el adelanto de ${enSoles(retenido)}.`;
}

/** Cuándo se canceló y qué pasa con lo pagado: la devolución o el crédito y su estado. */
export function CancelacionDeLaReserva({ cancelacion }: { cancelacion: Cancelacion }) {
  return (
    <>
      <p>{`Cancelada el ${momentoDelLocal(cancelacion.canceladaEn)}.`}</p>
      <p className="font-semibold text-tinta">{textoDeLaCompensacion(cancelacion)}</p>
    </>
  );
}
