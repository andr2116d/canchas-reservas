import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { celularLegible, enSoles } from "@/compartido/ui/textos-del-local";
import { COLOR_DEL_ESTADO } from "@/compartido/reservas/estado-de-reserva";
import { NOMBRE_DEL_ESTADO, type TurnoDeLaAgenda } from "../servicios/agenda";
import type { PanelDelPersonal } from "../utilidades/procesos";
import { AccionesDelTurno } from "./acciones-del-turno";

function Cliente({ cliente }: { cliente: TurnoDeLaAgenda["cliente"] }) {
  return (
    <span className="col-span-2 flex min-w-0 flex-col lg:order-2 lg:col-span-1">
      <span className="truncate font-semibold text-tinta">{cliente.nombre}</span>
      {cliente.celular ? (
        <a href={`tel:+51${cliente.celular}`} className="w-fit py-0.5 text-sm text-botella tabular-nums underline-offset-4 hover:underline">
          {celularLegible(cliente.celular)}
        </a>
      ) : (
        <span className="text-sm text-grava">Sin celular</span>
      )}
    </span>
  );
}

/** Si llegó antes de su hora, la cancha puede seguir ocupada: dice que llegó, no que juega. */
function Etiqueta({ turno }: { turno: TurnoDeLaAgenda }) {
  if (turno.llegoEn)
    return (
      <>
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${COLOR_DEL_ESTADO.CONFIRMADA}`}>Llegó a las {horaEnLima(turno.llegoEn)}</span>
        <span className="text-xs text-grava">Empieza a las {turno.desde}</span>
      </>
    );
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${COLOR_DEL_ESTADO[turno.estado]}`}>{NOMBRE_DEL_ESTADO[turno.estado]}</span>;
}

function Estado({ turno }: { turno: TurnoDeLaAgenda }) {
  return (
    <span className="flex flex-col items-end gap-1 text-right lg:order-3 lg:items-start lg:text-left">
      <Etiqueta turno={turno} />
      {turno.sinLlegar && <span className="inline-flex rounded-full border border-alerta px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-alerta">Sin llegar</span>}
      {turno.minutosPendienteDeCierre !== null && (
        <span className="text-xs font-bold text-alerta">Pendiente de cierre · {turno.minutosPendienteDeCierre} min</span>
      )}
      {turno.venceEn && <span className="text-xs text-grava">Retiene el turno hasta las {horaEnLima(turno.venceEn)}</span>}
    </span>
  );
}

const SIN_SALDO_POR_COBRAR = new Set<TurnoDeLaAgenda["estado"]>(["CANCELADA", "EXPIRADA", "AUSENTE"]);

/** Lo pagado y el saldo. Una confirmada con saldo resalta cuánto falta cobrar; sin saldo, dice «Pagada». */
function Cobro({ turno }: { turno: TurnoDeLaAgenda }) {
  const confirmada = turno.estado === "CONFIRMADA";
  const muestraSaldo = !SIN_SALDO_POR_COBRAR.has(turno.estado);
  return (
    <span className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm lg:order-4 lg:col-span-1 lg:flex-col lg:items-start">
      <dl className="flex gap-x-4 tabular-nums lg:grid lg:grid-cols-[auto_auto] lg:gap-x-3">
        <div className="flex gap-1.5 lg:contents">
          <dt className="text-grava">Pagado</dt>
          <dd className="font-semibold text-tinta lg:text-right">{enSoles(turno.pagado)}</dd>
        </div>
        {muestraSaldo && (
          <div className="flex gap-1.5 lg:contents">
            <dt className="text-grava">Saldo</dt>
            <dd className="font-semibold text-tinta lg:text-right">{enSoles(turno.saldo)}</dd>
          </div>
        )}
      </dl>
      {confirmada && turno.pagada && <span className="w-fit rounded-full bg-[#e3f2e8] px-2.5 py-0.5 text-xs font-bold text-[#1f7a4d]">Pagada</span>}
      {confirmada && !turno.pagada && <span className="w-fit rounded-full bg-[#fbf1dc] px-2.5 py-0.5 text-xs font-bold text-[#7a4d00]">Falta cobrar {enSoles(turno.saldo)}</span>}
      {turno.cargoRechazado && <span className="text-xs font-semibold text-alerta">Cargo de material rechazado · Pendiente · {enSoles(turno.cargoRechazado)}</span>}
    </span>
  );
}

/** Una reserva del día: horario, cancha, cliente, estado, cobro y las acciones que su estado permite. */
export function TurnoDeLaAgenda({ turno, panel }: { turno: TurnoDeLaAgenda; panel: PanelDelPersonal }) {
  const conSaldo = turno.estado === "CONFIRMADA" && !turno.pagada;
  return (
    <li
      data-estado={turno.estado}
      className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-2 rounded-2xl border bg-papel px-4 py-3 shadow-sm lg:grid-cols-[7.5rem_minmax(0,1fr)_13rem_10rem_auto] lg:items-center lg:py-3.5 ${conSaldo ? "border-[#e8c97a]" : "border-white/80"} ${turno.estado === "EXPIRADA" ? "opacity-70" : ""}`}
    >
      <span className="flex flex-col lg:order-1">
        <span className="font-titular text-xl leading-none font-black text-cancha tabular-nums">{`${turno.desde}–${turno.hasta}`}</span>
        <span className="text-sm font-semibold text-tinta">{turno.cancha.nombre}</span>
        <span className="text-xs text-grava">{NOMBRE_DEL_TIPO[turno.cancha.tipo]} · {turno.codigo}</span>
      </span>
      <Estado turno={turno} />
      <Cliente cliente={turno.cliente} />
      <Cobro turno={turno} />
      <AccionesDelTurno turno={turno} panel={panel} />
    </li>
  );
}
