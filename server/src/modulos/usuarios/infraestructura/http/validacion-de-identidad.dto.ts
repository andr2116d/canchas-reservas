import { IsString } from 'class-validator';
import type { DatosDelDocumentoFisico } from '../../aplicacion/validar-identidad.use-case';
import { COMO_TEXTO } from './datos-personales.dto';

/** Cuerpo de `POST /api/recepcion/clientes/:id/identidad/validacion`. */
export class ValidacionDeIdentidadDto implements DatosDelDocumentoFisico {
  @IsString(COMO_TEXTO)
  numeroDocumento: string;

  @IsString(COMO_TEXTO)
  nombres: string;

  @IsString(COMO_TEXTO)
  apellidos: string;

  @IsString(COMO_TEXTO)
  fechaNacimiento: string;
}
