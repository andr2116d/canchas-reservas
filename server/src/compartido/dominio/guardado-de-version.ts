import type { ConflictoError } from './dominio.error';

/** La versión que rige de una regla del local, si alguna vez se guardó una. */
export interface VersionVigente<T> {
  id: number;
  valor: T;
}

/** Lo que se quiere guardar y la versión sobre la que se editó (vacía si no había ninguna guardada). */
export interface PedidoDeVersion<T> {
  valor: T;
  versionLeida: number | null;
}

/** Cómo se comparan los valores de una regla y qué se responde si cambió mientras se editaba. */
export interface ReglaDeGuardado<T> {
  /** Lo que rige mientras no se guarde ninguna versión; sin él, no rige nada. */
  porDefecto?: T;
  iguales(a: T, b: T): boolean;
  conflicto(vigente: T | undefined, version: number | null): ConflictoError;
}

/**
 * Qué guardar: nada si ya rige ese valor (aunque el formulario esté desactualizado), el valor
 * pedido si se editó sobre la versión vigente, o un conflicto si otra persona la cambió.
 */
export function decidirGuardadoDeVersion<T>(
  actual: VersionVigente<T> | undefined,
  { valor, versionLeida }: PedidoDeVersion<T>,
  regla: ReglaDeGuardado<T>,
): T | undefined {
  const vigente = actual ? actual.valor : regla.porDefecto;
  if (vigente !== undefined && regla.iguales(vigente, valor)) return undefined;
  const version = actual?.id ?? null;
  if (versionLeida !== version) throw regla.conflicto(vigente, version);
  return valor;
}
