import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from '../../../compartido/dominio/guardado-de-version';
import { type VentanaDeLlegada, VENTANA_INICIAL } from './ventana-de-llegada';

/** La versión que rige ahora, si alguna vez se guardó una. */
export interface VentanaGuardada {
  id: number;
  ventana: VentanaDeLlegada;
}

/**
 * Otra persona guardó otra ventana mientras se editaba. Son dos campos: el aviso va para todo
 * el formulario, con la ventana vigente para revisarla.
 */
export class VentanaCambioMientrasSeEditabaError extends ConflictoError {
  constructor(vigente: VentanaDeLlegada, version: number | null) {
    super(
      `La ventana cambió mientras se editaba: ahora es de ${vigente.minutosAntes} min antes y ${vigente.minutosDespues} min después. Revísala y guarda otra vez.`,
      {},
      {
        minutosAntes: vigente.minutosAntes,
        minutosDespues: vigente.minutosDespues,
        version,
      },
    );
  }
}

const REGLA_DE_LA_VENTANA: ReglaDeGuardado<VentanaDeLlegada> = {
  porDefecto: VENTANA_INICIAL,
  iguales: (a, b) =>
    a.minutosAntes === b.minutosAntes && a.minutosDespues === b.minutosDespues,
  conflicto: (vigente, version) =>
    new VentanaCambioMientrasSeEditabaError(
      vigente ?? VENTANA_INICIAL,
      version,
    ),
};

/**
 * Qué guardar: nada si ya rige esa ventana (aunque el formulario esté desactualizado), la pedida
 * si se editó sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: VentanaGuardada | undefined,
  pedido: { ventana: VentanaDeLlegada; versionLeida: number | null },
): VentanaDeLlegada | undefined {
  return decidirGuardadoDeVersion(
    actual && { id: actual.id, valor: actual.ventana },
    { valor: pedido.ventana, versionLeida: pedido.versionLeida },
    REGLA_DE_LA_VENTANA,
  );
}
