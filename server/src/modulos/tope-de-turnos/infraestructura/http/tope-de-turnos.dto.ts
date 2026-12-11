import { IsString } from 'class-validator';
import { VersionLeida } from '../../../../compartido/infraestructura/http/version-leida';
import type { DatosDelTope } from '../../aplicacion/definir-tope-de-turnos.use-case';

/** Cuerpo de `PUT /api/tope-de-turnos`; el rango de los turnos lo valida el dominio. */
export class DefinirTopeDeTurnosDto implements DatosDelTope {
  @IsString({ message: 'Ingresa los turnos como texto.' })
  turnos: string;

  /** Vacía (null) si se editó sobre el tope por defecto. */
  @VersionLeida()
  versionLeida: number | null;
}
