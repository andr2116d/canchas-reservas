import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from '../../../compartido/dominio/guardado-de-version';
import type { ReglaDeCancelacion } from './regla-de-cancelacion';

/** La versión que rige ahora, si alguna vez se guardó una. */
export interface ReglaGuardada {
  id: number;
  regla: ReglaDeCancelacion;
}

/** «el 100 % desde 24 h, el 50 % desde 6 h y el 0 % desde 0 h», de más a menos anticipación. */
function rangosEnTexto(regla: ReglaDeCancelacion): string {
  const partes = regla.rangos.map(
    ({ porcentaje, desdeHoras }) => `el ${porcentaje} % desde ${desdeHoras} h`,
  );
  if (partes.length === 1) return partes[0];
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

/**
 * Otra persona guardó otra regla mientras se editaba. Son varios rangos: el aviso va para todo
 * el formulario, con la regla vigente para revisarla.
 */
export class ReglaCambioMientrasSeEditabaError extends ConflictoError {
  constructor(vigente: ReglaDeCancelacion | undefined, version: number | null) {
    const mensaje = vigente
      ? `La regla de cancelación cambió mientras se editaba: ahora devuelve ${rangosEnTexto(vigente)}. Revísala y guarda otra vez.`
      : 'La regla de cancelación cambió mientras se editaba: ya no hay una guardada. Recarga la página.';
    super(
      mensaje,
      {},
      { version, rangos: vigente ? [...vigente.rangos] : null },
    );
  }
}

// Sin regla por defecto: la propuesta no rige hasta guardarla.
const REGLA_DE_GUARDADO: ReglaDeGuardado<ReglaDeCancelacion> = {
  iguales: (a, b) => a.igualA(b),
  conflicto: (vigente, version) =>
    new ReglaCambioMientrasSeEditabaError(vigente, version),
};

/**
 * Qué guardar: nada si ya rige esa regla (aunque el formulario esté desactualizado), la pedida
 * si se editó sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: ReglaGuardada | undefined,
  pedido: { regla: ReglaDeCancelacion; versionLeida: number | null },
): ReglaDeCancelacion | undefined {
  return decidirGuardadoDeVersion(
    actual && { id: actual.id, valor: actual.regla },
    { valor: pedido.regla, versionLeida: pedido.versionLeida },
    REGLA_DE_GUARDADO,
  );
}
