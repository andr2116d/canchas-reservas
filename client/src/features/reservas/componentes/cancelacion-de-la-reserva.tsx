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

function textoDeLaCompensacion({ compensacion, retenido, devueltoASusMedios, devueltoAlCredito }: Cancelacion): string | null {
  if (compensacion) return `${FORMA[compensacion.forma]}: ${enSoles(compensacion.importe)} · ${avance(compensacion)}`;
  if (devueltoASusMedios !== "0.00" || devueltoAlCredito !== "0.00") return null;
  if (retenido === "0.00") return "No había nada pagado: no hay nada que devolver.";
  return `No hay nada que devolver: se retuvo el adelanto de ${enSoles(retenido)}.`;
}

/** Cuándo se canceló y qué pasa con lo pagado: lo que vuelve solo, la devolución o el crédito y su estado. */
export function CancelacionDeLaReserva({ cancelacion }: { cancelacion: Cancelacion }) {
  const compensacion = textoDeLaCompensacion(cancelacion);
  return (
    <>
      <p>{`Cancelada el ${momentoDelLocal(cancelacion.canceladaEn)}.`}</p>
      {cancelacion.devueltoASusMedios !== "0.00" && (
        <p className="font-semibold text-tinta">{`Vuelve a tu tarjeta o Yape: ${enSoles(cancelacion.devueltoASusMedios)}. Cuánto tarda en verse depende de tu banco.`}</p>
      )}
      {cancelacion.devueltoAlCredito !== "0.00" && (
        <p className="font-semibold text-tinta">{`Volvió a tu crédito: ${enSoles(cancelacion.devueltoAlCredito)}. Úsalo al pagar tu próxima reserva.`}</p>
      )}
      {compensacion && <p className="font-semibold text-tinta">{compensacion}</p>}
    </>
  );
}
