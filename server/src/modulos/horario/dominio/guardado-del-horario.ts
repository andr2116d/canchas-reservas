import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from '../../../compartido/dominio/guardado-de-version';
import type { HorarioSemanal } from './horario-semanal';

/** La versión que rige ahora, si alguna vez se guardó una. */
export interface HorarioGuardado {
  id: number;
  horario: HorarioSemanal;
}

/**
 * Otra persona guardó otro horario mientras se editaba. Son siete días: el aviso va para todo el
 * formulario y la pantalla, al refrescar, muestra el que rige.
 */
export class HorarioCambioMientrasSeEditabaError extends ConflictoError {
  constructor(vigente: HorarioSemanal | undefined, version: number | null) {
    const mensaje = vigente
      ? 'El horario cambió mientras se editaba: otra persona guardó uno nuevo. Revísalo y guarda otra vez.'
      : 'El horario cambió mientras se editaba: ya no hay uno guardado. Recarga la página.';
    super(mensaje, {}, { version });
  }
}

// Sin horario por defecto: sin guardar, el local no ofrece turnos.
const REGLA_DEL_HORARIO: ReglaDeGuardado<HorarioSemanal> = {
  iguales: (a, b) => a.igualA(b),
  conflicto: (vigente, version) =>
    new HorarioCambioMientrasSeEditabaError(vigente, version),
};

/**
 * Qué guardar: nada si ya rige ese horario (aunque el formulario esté desactualizado), el pedido
 * si se editó sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: HorarioGuardado | undefined,
  pedido: { horario: HorarioSemanal; versionLeida: number | null },
): HorarioSemanal | undefined {
  return decidirGuardadoDeVersion(
    actual && { id: actual.id, valor: actual.horario },
    { valor: pedido.horario, versionLeida: pedido.versionLeida },
    REGLA_DEL_HORARIO,
  );
}
