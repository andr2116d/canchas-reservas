import { IsString } from 'class-validator';
import { VersionLeida } from '../../../../compartido/infraestructura/http/version-leida';
import type { DatosDelAdelanto } from '../../aplicacion/definir-adelanto.use-case';

/** Cuerpo de `PUT /api/adelanto`; el rango del porcentaje lo valida el dominio. */
export class DefinirAdelantoDto implements DatosDelAdelanto {
  @IsString({ message: 'Ingresa el porcentaje como texto.' })
  porcentaje: string;

  /** Vacía (null) si todavía no había un adelanto guardado. */
  @VersionLeida()
  versionLeida: number | null;
}
