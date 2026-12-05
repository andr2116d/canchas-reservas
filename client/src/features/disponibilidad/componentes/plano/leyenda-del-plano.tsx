import type { EstadoDelTurno } from "../../servicios/disponibilidad";
import { conteoDeEstados, type EstadoEnElPlano } from "../../utilidades/plano-del-local";

const TEXTO: Record<EstadoDelTurno, [string, string]> = {
  DISPONIBLE: ["libre", "libres"],
  PENDIENTE: ["separada por pagar", "separadas por pagar"],
  OCUPADO: ["ocupada", "ocupadas"],
  MANTENIMIENTO: ["en mantenimiento", "en mantenimiento"],
  SIN_LUZ: ["sin luz a esta hora", "sin luz a esta hora"],
  YA_EMPEZO: ["ya empezó", "ya empezaron"],
};

/** Qué significa cada color, solo con los estados que hay a esa hora y cuántas canchas tiene cada uno. */
export function LeyendaDelPlano({ estados }: { estados: EstadoEnElPlano[] }) {
  const conteo = conteoDeEstados(estados);
  if (conteo.length === 0) return null;
  return (
    <ul aria-label="Qué significa cada color" className="vidrio-del-plano leyenda-del-plano">
      {conteo.map(({ estado, cantidad }) => (
        <li key={estado}>
          <span aria-hidden="true" data-estado={estado} className="leyenda-del-plano__muestra" />
          {cantidad} {TEXTO[estado][cantidad === 1 ? 0 : 1]}
        </li>
      ))}
    </ul>
  );
}
