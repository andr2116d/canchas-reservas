import { ConflictoError } from '../../../compartido/dominio/dominio.error';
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

/**
 * Qué guardar: nada si el tope ya es ese (aunque el formulario esté desactualizado), el tope
 * pedido si se editó sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardado(
  actual: TopeGuardado | undefined,
  { tope, versionLeida }: PedidoDeTope,
): TopeDeTurnos | undefined {
  const vigente = actual?.tope ?? TopeDeTurnos.porDefecto();
  if (vigente.igualA(tope)) return undefined;
  const version = actual?.id ?? null;
  if (versionLeida !== version)
    throw new TopeCambioMientrasSeEditabaError(vigente, version);
  return tope;
}
