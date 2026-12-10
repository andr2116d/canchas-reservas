import {
  IsDefined,
  IsInt,
  IsString,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { MAXIMO_ID } from '../../../../compartido/dominio/id';
import type { DatosDelTope } from '../../aplicacion/definir-tope-de-turnos.use-case';

const VERSION_NO_VALIDA =
  'La versión que se editó no es válida. Recarga la página.';

/** Cuerpo de `PUT /api/tope-de-turnos`; el rango de los turnos lo valida el dominio. */
export class DefinirTopeDeTurnosDto implements DatosDelTope {
  @IsString({ message: 'Ingresa los turnos como texto.' })
  turnos: string;

  /** Vacía (null) si se editó sobre el tope por defecto; nunca se omite. */
  @IsDefined({ message: VERSION_NO_VALIDA })
  @ValidateIf((datos: DefinirTopeDeTurnosDto) => datos.versionLeida !== null)
  @IsInt({ message: VERSION_NO_VALIDA })
  @Min(1, { message: VERSION_NO_VALIDA })
  @Max(MAXIMO_ID, { message: VERSION_NO_VALIDA })
  versionLeida: number | null;
}
