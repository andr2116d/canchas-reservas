import type { DocumentoIdentidad } from '../../../compartido/dominio/documento-identidad.value-object';
import type { NombrePersona } from '../../../compartido/dominio/nombre-persona.value-object';
import type { FechaNacimiento } from '../dominio/fecha-nacimiento.value-object';

export const IDENTIDADES = Symbol('IDENTIDADES');

/** Los datos de identidad de una cuenta de jugador, ya descifrados. */
export interface IdentidadGuardada {
  nombres: string;
  apellidos: string;
  documento: DocumentoIdentidad;
  validadaEn: Date | null;
}

/** Lo que queda guardado al validar: los datos como figuran en el documento físico. */
export interface IdentidadValidada {
  nombres: NombrePersona;
  apellidos: NombrePersona;
  fechaNacimiento: FechaNacimiento;
  validadaPorId: number;
  validadaEn: Date;
}

export interface Identidades {
  buscarJugador(usuarioId: number): Promise<IdentidadGuardada | undefined>;
  /** Guarda la validación solo si la cuenta no estaba validada; `false` si ya lo estaba. */
  validar(usuarioId: number, validacion: IdentidadValidada): Promise<boolean>;
}
