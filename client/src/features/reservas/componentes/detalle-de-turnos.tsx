import { enSoles } from "@/compartido/ui/textos-del-local";
import type { TurnoDeMiReserva } from "../servicios/reservas";

/** Cada hora del bloque, con su precio y su parte del adelanto; no se muestra si hay un solo turno. */
export function DetalleDeTurnos({ turnos }: { turnos?: TurnoDeMiReserva[] }) {
  if (!turnos || turnos.length <= 1) return null;
  return (
    <div className="detalle-de-turnos">
      <h3 className="detalle-de-turnos__titulo">Detalle por turno</h3>
      <ol aria-label="Detalle por turno" className="detalle-de-turnos__lista">
        {turnos.map((item) => (
          <li key={item.desde} className="detalle-de-turnos__fila">
            <span className="flex flex-wrap items-center gap-2">
              <strong className="tabular-nums">{item.desde}–{item.hasta}</strong>
              {item.liberado && (
                <span className="rounded-full bg-tiza px-2 py-0.5 text-xs font-semibold text-grava">Liberado</span>
              )}
            </span>
            <span className="detalle-de-turnos__montos tabular-nums">
              <strong>{enSoles(item.precio)}</strong>
              <span>Adelanto: {enSoles(item.adelanto)}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
