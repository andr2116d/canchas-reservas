import Link from "next/link";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { COLOR_DEL_ESTADO } from "@/compartido/reservas/estado-de-reserva";
import { diaLargo, enSoles } from "@/compartido/ui/textos-del-local";
import type { ReservaEnMiLista } from "../servicios/reservas";
import { NOMBRE_PARA_EL_JUGADOR, partesDelDia, POR_CERRAR, quedaPorCerrar } from "../utilidades/textos-de-mis-reservas";

/** Por jugar: cuánto falta pagar. En el historial: su precio. */
function Detalle({ reserva, porJugar }: { reserva: ReservaEnMiLista; porJugar: boolean }) {
  if (porJugar) return <>{reserva.saldo === "0.00" ? "Pagada" : `Falta pagar ${enSoles(reserva.saldo)}`}</>;
  return <>{enSoles(reserva.precio)}</>;
}

/** En el historial, un turno que el local no cerró ya terminó: no se muestra con su estado de antes. */
function Etiqueta({ estado, porJugar }: { estado: ReservaEnMiLista["estado"]; porJugar: boolean }) {
  const porCerrar = !porJugar && quedaPorCerrar(estado);
  return (
    <span className={`mb-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${COLOR_DEL_ESTADO[porCerrar ? "FINALIZADA" : estado]}`}>
      {porCerrar ? POR_CERRAR : NOMBRE_PARA_EL_JUGADOR[estado]}
    </span>
  );
}

/** Una reserva con su día en forma de calendario, el turno, el estado y el enlace a su detalle. */
export function TarjetaDeMiReserva({ reserva, porJugar }: { reserva: ReservaEnMiLista; porJugar: boolean }) {
  const { semana, dia, mes } = partesDelDia(reserva.fecha);
  return (
    <Link href={`/inicio/mis-reservas/${reserva.codigo}`} className="tarjeta-de-mi-reserva" data-por-jugar={porJugar ? "" : undefined}>
      <span aria-hidden="true" className="tarjeta-de-mi-reserva__dia">
        <span className="text-xs font-bold uppercase">{semana}</span>
        <span className="font-titular text-3xl leading-none font-black">{dia}</span>
        <span className="text-xs font-bold uppercase">{mes}</span>
      </span>
      <span className="flex min-w-0 flex-col items-start">
        <Etiqueta estado={reserva.estado} porJugar={porJugar} />
        <span className="font-bold text-tinta">
          {reserva.cancha.nombre} · {NOMBRE_DEL_TIPO[reserva.cancha.tipo]}
          <span className="sr-only">, {diaLargo(reserva.fecha)}</span>
        </span>
        <span className="font-titular text-2xl leading-tight font-black text-cancha tabular-nums">
          {reserva.desde}–{reserva.hasta}
        </span>
        <span className="text-sm text-grava">
          <Detalle reserva={reserva} porJugar={porJugar} />
        </span>
      </span>
    </Link>
  );
}
