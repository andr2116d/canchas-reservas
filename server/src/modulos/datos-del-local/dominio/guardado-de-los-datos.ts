import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from '../../../compartido/dominio/guardado-de-version';
import type { DatosDelLocal } from './datos-del-local';

/** La versión que rige ahora, si alguna vez se guardó una. */
export interface DatosGuardados {
  id: number;
  datos: DatosDelLocal;
}

/**
 * Otra persona guardó otros datos del local mientras se editaban. Son varios datos: el aviso va
 * para todo el formulario y la pantalla, al refrescar, muestra los que rigen.
 */
export class DatosCambiaronMientrasSeEditabanError extends ConflictoError {
  constructor(vigentes: DatosDelLocal | undefined, version: number | null) {
    const mensaje = vigentes
      ? 'Los datos del local cambiaron mientras se editaban: otra persona guardó otros. Revísalos y guarda otra vez.'
      : 'Los datos del local cambiaron mientras se editaban: ya no hay unos guardados. Recarga la página.';
    super(mensaje, {}, { version });
  }
}

// Sin datos por defecto: mientras no se guarden, la web dice que se configuran en administración.
const REGLA_DE_LOS_DATOS: ReglaDeGuardado<DatosDelLocal> = {
  iguales: (a, b) => a.camposQueCambian(b).length === 0,
  conflicto: (vigentes, version) =>
    new DatosCambiaronMientrasSeEditabanError(vigentes, version),
};

/**
 * Qué guardar: nada si ya rigen esos datos (aunque el formulario esté desactualizado), los pedidos
 * si se editaron sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: DatosGuardados | undefined,
  pedido: { datos: DatosDelLocal; versionLeida: number | null },
): DatosDelLocal | undefined {
  return decidirGuardadoDeVersion(
    actual && { id: actual.id, valor: actual.datos },
    { valor: pedido.datos, versionLeida: pedido.versionLeida },
    REGLA_DE_LOS_DATOS,
  );
}
