import { TARJETA } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MiReserva, PagoDeMiReserva } from "../servicios/reservas";
import { momentoDelLocal } from "../utilidades/textos-de-la-reserva";

const CONCEPTO: Record<PagoDeMiReserva["concepto"], string> = { ADELANTO: "Pagaste el adelanto", SALDO: "Pagaste el saldo", MATERIAL: "Pagaste el material" };
const METODO: Record<PagoDeMiReserva["metodo"], string> = { EFECTIVO: "en efectivo", YAPE: "con Yape", PLIN: "con Plin" };

function Fila({ concepto, monto, fuerte = false }: { concepto: string; monto: string; fuerte?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${fuerte ? "border-t border-linea pt-2" : ""}`}>
      <dt className={fuerte ? "font-bold text-tinta" : "text-grava"}>{concepto}</dt>
      <dd className="font-bold tabular-nums">{monto}</dd>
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
          <Fila key={`${pago.concepto}-${pago.fecha}`} concepto={`${CONCEPTO[pago.concepto]} ${METODO[pago.metodo]} · ${momentoDelLocal(pago.fecha)}`} monto={enSoles(pago.monto)} />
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
