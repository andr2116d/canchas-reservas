import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from '../../../compartido/dominio/guardado-de-version';
import { TopeDeTurnos } from './tope-de-turnos.value-object';

/** La versión que rige ahora, si alguna vez se guardó una. */
export interface TopeGuardado {
  id: number;
  tope: TopeDeTurnos;
}

/** El tope que se quiere guardar y la versión sobre la que se editó (vacía si era el de por defecto). */
export interface PedidoDeTope {
  tope: TopeDeTurnos;
  versionLeida: number | null;
}

/** Otra persona guardó otro tope mientras se editaba: se devuelve el vigente para revisarlo. */
export class TopeCambioMientrasSeEditabaError extends ConflictoError {
  constructor(vigente: TopeDeTurnos, version: number | null) {
    const turnos = vigente.valor === 1 ? '1 turno' : `${vigente.valor} turnos`;
    const mensaje = `El tope cambió mientras se editaba: ahora es de ${turnos}. Revísalo y guarda otra vez.`;
    super(mensaje, { turnos: mensaje }, { turnos: vigente.valor, version });
  }
}

const REGLA_DEL_TOPE: ReglaDeGuardado<TopeDeTurnos> = {
  porDefecto: TopeDeTurnos.porDefecto(),
  iguales: (a, b) => a.igualA(b),
  // Con un tope por defecto siempre hay uno vigente.
  conflicto: (vigente, version) =>
    new TopeCambioMientrasSeEditabaError(
      vigente ?? TopeDeTurnos.porDefecto(),
      version,
    ),
};

/**
 * Qué guardar: nada si el tope ya es ese (aunque el formulario esté desactualizado), el tope
 * pedido si se editó sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: TopeGuardado | undefined,
  { tope, versionLeida }: PedidoDeTope,
): TopeDeTurnos | undefined {
  return decidirGuardadoDeVersion(
    actual && { id: actual.id, valor: actual.tope },
    { valor: tope, versionLeida },
    REGLA_DEL_TOPE,
  );
}
