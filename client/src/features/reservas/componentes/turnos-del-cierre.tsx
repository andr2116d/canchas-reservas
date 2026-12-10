import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import type { RangoDeTurno, TurnoDelCierre } from "../servicios/finalizacion.api";

const rango = ({ inicio, fin }: RangoDeTurno) => `${horaEnLima(inicio)} – ${horaEnLima(fin)}`;

/** Une una lista de rangos horarios en español: «19:00 – 20:00 y 20:00 – 21:00». */
export function describirRangos(turnos: RangoDeTurno[]): string {
  const textos = turnos.map(rango);
  if (textos.length <= 1) return textos[0] ?? "";
  return `${textos.slice(0, -1).join(", ")} y ${textos.at(-1)}`;
}

function estadoVisual(turno: TurnoDelCierre, ahoraMs: number, liberando: boolean) {
  if (turno.sinEmpezar) {
    return liberando
      ? { etiqueta: "Quedará libre", clase: "border-cancha/40 bg-cancha/10 text-cancha" }
      : { etiqueta: "Sin empezar", clase: "border-amber-300/80 bg-amber-50/80 text-amber-900" };
  }
  if (Date.parse(turno.fin) <= ahoraMs) {
    return { etiqueta: "Jugado", clase: "border-borde bg-white/70 text-tinta-suave" };
  }
  return { etiqueta: "En juego", clase: "border-botella/30 bg-botella/10 text-botella" };
}

/** Línea de tiempo por hora del partido para distinguir lo jugado de lo que aún no empieza. */
export function TurnosDelCierre({
  turnos,
  ahora,
  liberando,
}: {
  turnos: TurnoDelCierre[];
  ahora: string;
  liberando: boolean;
}) {
  if (turnos.length === 0) return null;
  const ahoraMs = Date.parse(ahora);
  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold tracking-wider text-tinta-suave uppercase">
        Turnos de la reserva ({turnos.length})
      </p>
      <ol className="flex flex-wrap gap-2" aria-label="Turnos de la reserva">
        {turnos.map((turno) => {
          const { etiqueta, clase } = estadoVisual(turno, ahoraMs, liberando);
          return (
            <li
              key={turno.inicio}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm backdrop-blur-sm transition-colors ${clase}`}
            >
              <span className="font-mono font-bold tabular-nums">{rango(turno)}</span>
              <span className="text-xs font-semibold">{etiqueta}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
