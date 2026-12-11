import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from '../../../compartido/dominio/guardado-de-version';
import type { PorcentajeDeAdelanto } from './porcentaje-de-adelanto.value-object';

/** La versión que rige ahora, si alguna vez se guardó una. */
export interface AdelantoGuardado {
  id: number;
  porcentaje: PorcentajeDeAdelanto;
}

/** Otra persona guardó otro adelanto mientras se editaba: se devuelve el vigente para revisarlo. */
export class AdelantoCambioMientrasSeEditabaError extends ConflictoError {
  constructor(
    vigente: PorcentajeDeAdelanto | undefined,
    version: number | null,
  ) {
    const mensaje = vigente
      ? `El adelanto cambió mientras se editaba: ahora es de ${vigente.valor} %. Revísalo y guarda otra vez.`
      : 'El adelanto cambió mientras se editaba: ya no hay uno guardado. Recarga la página.';
    super(
      mensaje,
      { porcentaje: mensaje },
      { porcentaje: vigente?.valor ?? null, version },
    );
  }
}

// Sin adelanto por defecto: la propuesta del 50 % no rige hasta guardarla.
const REGLA_DEL_ADELANTO: ReglaDeGuardado<PorcentajeDeAdelanto> = {
  iguales: (a, b) => a.igualA(b),
  conflicto: (vigente, version) =>
    new AdelantoCambioMientrasSeEditabaError(vigente, version),
};

/**
 * Qué guardar: nada si ya rige ese porcentaje (aunque el formulario esté desactualizado), el
 * pedido si se editó sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: AdelantoGuardado | undefined,
  pedido: { porcentaje: PorcentajeDeAdelanto; versionLeida: number | null },
): PorcentajeDeAdelanto | undefined {
  return decidirGuardadoDeVersion(
    actual && { id: actual.id, valor: actual.porcentaje },
    { valor: pedido.porcentaje, versionLeida: pedido.versionLeida },
    REGLA_DEL_ADELANTO,
  );
}
