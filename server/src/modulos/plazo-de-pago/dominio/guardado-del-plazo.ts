import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from '../../../compartido/dominio/guardado-de-version';
import { MinutosParaPagar } from './minutos-para-pagar.value-object';
import { MINUTOS_POR_DEFECTO } from './plazo-de-pago.repository';

/** La versión que rige ahora, si alguna vez se guardó una. */
export interface PlazoGuardado {
  id: number;
  minutos: MinutosParaPagar;
}

/** Otra persona guardó otro plazo mientras se editaba: se devuelve el vigente para revisarlo. */
export class PlazoCambioMientrasSeEditabaError extends ConflictoError {
  constructor(vigente: MinutosParaPagar, version: number | null) {
    const minutos =
      vigente.valor === 1 ? '1 minuto' : `${vigente.valor} minutos`;
    const mensaje = `El plazo cambió mientras se editaba: ahora es de ${minutos}. Revísalo y guarda otra vez.`;
    super(mensaje, { minutos: mensaje }, { minutos: vigente.valor, version });
  }
}

const POR_DEFECTO = MinutosParaPagar.restaurar(MINUTOS_POR_DEFECTO);

const REGLA_DEL_PLAZO: ReglaDeGuardado<MinutosParaPagar> = {
  porDefecto: POR_DEFECTO,
  iguales: (a, b) => a.igualA(b),
  conflicto: (vigente, version) =>
    new PlazoCambioMientrasSeEditabaError(vigente ?? POR_DEFECTO, version),
};

/**
 * Qué guardar: nada si ya rige ese plazo (aunque el formulario esté desactualizado), el pedido
 * si se editó sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: PlazoGuardado | undefined,
  pedido: { minutos: MinutosParaPagar; versionLeida: number | null },
): MinutosParaPagar | undefined {
  return decidirGuardadoDeVersion(
    actual && { id: actual.id, valor: actual.minutos },
    { valor: pedido.minutos, versionLeida: pedido.versionLeida },
    REGLA_DEL_PLAZO,
  );
}
