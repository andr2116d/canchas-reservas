import { aCentimosExactos, enTextoDeSoles } from "@/compartido/dinero/redondeo";
import { TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MiReserva, PagoDeMiReserva } from "../servicios/reservas";
import { COMO_SE_PAGO, momentoDelLocal } from "../utilidades/textos-de-la-reserva";

const CONCEPTO: Record<PagoDeMiReserva["concepto"], string> = { ADELANTO: "Pagaste el adelanto", SALDO: "Pagaste el saldo", MATERIAL: "Pagaste el material" };

/** En efectivo con céntimos sueltos: lo que entregó y lo que se redondeó a su favor. */
function redondeoDelPago(monto: string, redondeo: string): string {
  const entregado = enTextoDeSoles(aCentimosExactos(monto) - aCentimosExactos(redondeo));
  return `Entregaste ${enSoles(entregado)} en efectivo: los ${enSoles(redondeo)} se redondearon a tu favor.`;
}

function Fila({ concepto, monto, nota, fuerte = false }: { concepto: string; monto: string; nota?: string; fuerte?: boolean }) {
  return (
    <div className={`flex flex-wrap justify-between gap-x-4 ${fuerte ? "border-t border-linea pt-2" : ""}`}>
      <dt className={fuerte ? "font-bold text-tinta" : "text-grava"}>{concepto}</dt>
      <dd className="font-bold tabular-nums">{monto}</dd>
      {nota && <dd className="basis-full text-xs text-grava">{nota}</dd>}
    </div>
  );
}

/** El precio, el adelanto, cada pago con su método y fecha, y lo que falta pagar. */
export function PagosDeMiReserva({ reserva }: { reserva: MiReserva }) {
  return (
    <section aria-labelledby="titulo-montos" className={TARJETA}>
      <h2 id="titulo-montos" className="font-titular text-3xl font-black text-cancha">Lo que pagas</h2>
      <dl className="mt-3 grid gap-2 text-sm">
        <Fila concepto="Precio final, con IGV" monto={enSoles(reserva.precio)} />
        <Fila concepto={`Adelanto para separar (${reserva.porcentajeDeAdelanto} %)`} monto={enSoles(reserva.adelanto)} />
        {reserva.pagos.map((pago) => (
          <Fila
            key={`${pago.concepto}-${pago.fecha}`}
            concepto={`${CONCEPTO[pago.concepto]} ${COMO_SE_PAGO[pago.metodo]} · ${momentoDelLocal(pago.fecha)}`}
            monto={enSoles(pago.monto)}
            nota={pago.redondeo && redondeoDelPago(pago.monto, pago.redondeo)}
          />
        ))}
        {reserva.saldo !== null && <Fila concepto="Falta pagar" monto={reserva.saldo === "0.00" ? "Pagada" : enSoles(reserva.saldo)} fuerte />}
      </dl>
      {reserva.adicionales.length > 0 && (
        <p className="mt-4 text-sm text-grava">
          Te tendrán listo: {reserva.adicionales.map((adicional) => adicional.nombre).join(", ")}. Solo se paga si se pierde o se rompe.
        </p>
      )}
      <p className="mt-4 text-xs text-grava">Este detalle no es un comprobante de pago.</p>
    </section>
  );
}
