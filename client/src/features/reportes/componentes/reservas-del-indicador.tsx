import Link from "next/link";
import { fechaEnLima } from "@/compartido/ui/fecha-en-lima";
import { BOTON_SECUNDARIO, TARJETA } from "@/compartido/ui/estilos";
import type { ReservaDelIndicador } from "../servicios/dashboard.servidor";
import { formatearAporte, rutaDelDashboard, type INDICADORES, type Periodo } from "../utilidades/indicadores";

const ESTADOS: Record<ReservaDelIndicador["estado"], string> = {
  PENDIENTE_DE_PAGO: "Pendiente de pago",
  PENDIENTE_DE_VALIDACION: "Pendiente de validación",
  CONFIRMADA: "Confirmada",
  EN_JUEGO: "En juego",
  FINALIZADA: "Finalizada",
  AUSENTE: "Ausente",
  CANCELADA: "Cancelada",
  EXPIRADA: "Expirada",
};

export function ReservasDelIndicador({ indicador, reservas, periodo, mes }: {
  indicador: (typeof INDICADORES)[number];
  reservas: ReservaDelIndicador[];
  periodo: Periodo;
  mes?: string;
}) {
  return (
    <section id="detalle-del-indicador" aria-labelledby="titulo-del-indicador" className={`${TARJETA} scroll-mt-6 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="titulo-del-indicador" className="font-titular text-2xl leading-tight font-black text-tinta">Detalle de {indicador.titulo.toLowerCase()}</h3>
        <Link href={rutaDelDashboard(periodo, undefined, mes)} className={BOTON_SECUNDARIO}>Cerrar detalle</Link>
      </div>
      <p className="text-sm leading-relaxed text-[#4A5F55]">{indicador.descripcion}</p>
      {reservas.length === 0 ? <p>No hay reservas para este indicador en el período.</p> : (
        <ul aria-label="Reservas del indicador" className="divide-y divide-linea">
          {reservas.map((reserva) => (
            <li key={reserva.codigo} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-bold text-tinta">{reserva.codigo} · {reserva.cancha}</p>
                <p className="text-base leading-relaxed text-[#4A5F55]">
                  Turno del <time dateTime={reserva.inicio}>{fechaEnLima(reserva.inicio)}</time> · {ESTADOS[reserva.estado]}
                </p>
              </div>
              <span className="text-lg font-bold text-tinta tabular-nums">{formatearAporte(reserva.aporte, indicador.unidad)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
