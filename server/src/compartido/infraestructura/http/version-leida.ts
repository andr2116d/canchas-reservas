import { applyDecorators } from '@nestjs/common';
import { IsDefined, IsInt, Max, Min, ValidateIf } from 'class-validator';
import { MAXIMO_ID } from '../../dominio/id';

const VERSION_NO_VALIDA =
  'La versión que se editó no es válida. Recarga la página.';

/**
 * La versión de una regla sobre la que se editó: un id, o null si se editó sin versión
 * guardada. Nunca se omite, para que ningún guardado pise a otro sin saberlo.
 */
export function VersionLeida(): PropertyDecorator {
  return applyDecorators(
    IsDefined({ message: VERSION_NO_VALIDA }),
    ValidateIf(
      (datos: { versionLeida?: unknown }) => datos.versionLeida !== null,
    ),
    IsInt({ message: VERSION_NO_VALIDA }),
    Min(1, { message: VERSION_NO_VALIDA }),
    Max(MAXIMO_ID, { message: VERSION_NO_VALIDA }),
  );
}
