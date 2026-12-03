import Image from "next/image";
import Link from "next/link";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { diaEnLima, sumarDias } from "@/compartido/ui/fecha-en-lima";
import { diaLargo, enSoles } from "@/compartido/ui/textos-del-local";
import type { ReservaEnMiLista } from "../servicios/reservas";
import fotoDeDia from "../../../../public/imagenes/fulbito-dia.jpg";
import fotoDeNoche from "../../../../public/imagenes/reflectores.jpg";

const BOTON = "inline-flex min-h-12 items-center justify-center rounded-full bg-capitan px-6 font-bold text-tinta hover:bg-[#e8f39c] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-capitan";

/** «hoy», «mañana» o el día completo, según el día del local. */
function cuando(fecha: string, ahora: string): string {
  const hoy = diaEnLima(ahora);
  if (fecha === hoy) return "hoy";
  if (fecha === sumarDias(hoy, 1)) return "mañana";
  return diaLargo(fecha);
}

/** Qué pasa con la reserva, dicho para el jugador. */
function situacion({ estado, saldo }: ReservaEnMiLista): string {
  if (estado === "PENDIENTE_DE_PAGO") return "Separada sin pagar: si no pagas a tiempo, el turno se libera.";
  if (estado === "PENDIENTE_DE_VALIDACION") return "Tu pago está en revisión.";
  if (estado === "EN_JUEGO") return "En juego ahora.";
  return saldo === "0.00" ? "Confirmada · pagada" : `Confirmada · falta pagar ${enSoles(saldo)} en el local`;
}

/** El próximo partido en grande, sobre la cancha de día o de noche, con lo que hay que hacer. */
export function ProximoPartido({ reserva, ahora }: { reserva: ReservaEnMiLista; ahora: string }) {
  const detalle = `/inicio/mis-reservas/${reserva.codigo}`;
  const deNoche = Number(reserva.desde.slice(0, 2)) >= 18;
  return (
    <section aria-labelledby="proximo-partido" className="proximo-partido">
      <Image src={deNoche ? fotoDeNoche : fotoDeDia} alt="" fill sizes="(min-width: 1024px) 48rem, 100vw" placeholder="blur" className="proximo-partido__foto" />
      <div className="relative flex max-w-xl flex-col gap-3">
        <h2 id="proximo-partido" className="flex items-center gap-2 font-semibold text-capitan first-letter:uppercase">
          <span aria-hidden="true" className="size-2 rounded-full bg-capitan" />
          Tu próximo partido · {cuando(reserva.fecha, ahora)}
        </h2>
        <p className="font-titular text-[clamp(5rem,14vw,8.5rem)] leading-[0.85] font-black text-papel tabular-nums">{reserva.desde}</p>
        <p className="text-lg text-tiza">
          <strong className="text-papel">{reserva.cancha.nombre}</strong> · {NOMBRE_DEL_TIPO[reserva.cancha.tipo]} · hasta las {reserva.hasta}
        </p>
        <p className="rounded-2xl border border-capitan/40 bg-capitan/15 px-4 py-2.5 text-tiza">{situacion(reserva)}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={detalle} className={BOTON}>{reserva.estado === "PENDIENTE_DE_PAGO" ? "Pagar ahora" : "Ver mi reserva"}</Link>
        </div>
      </div>
    </section>
  );
}
