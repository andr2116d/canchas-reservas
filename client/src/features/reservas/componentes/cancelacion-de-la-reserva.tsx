import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MiReserva } from "../servicios/reservas";
import { momentoDelLocal } from "../utilidades/textos-de-la-reserva";

type Cancelacion = NonNullable<MiReserva["cancelacion"]>;

const PENDIENTE: Record<NonNullable<Cancelacion["compensacion"]>["forma"], string> = {
  DINERO: "Devolución en dinero: {importe} · Pendiente: la entrega recepción.",
  CREDITO: "Crédito para otra reserva: {importe} · Pendiente: lo habilita recepción.",
};

function textoDeLaCompensacion({ compensacion, retenido }: Cancelacion): string {
  if (compensacion) return PENDIENTE[compensacion.forma].replace("{importe}", enSoles(compensacion.importe));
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
