import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { TIPOS_DOCUMENTO } from '../../../../compartido/dominio/documento-identidad.value-object';
import { COMO_TEXTO } from './datos-personales.dto';

/** Buscar un cliente por documento o por celular; que sea uno u otro lo revisa el caso de uso. */
export class BuscarClienteDto {
  @IsOptional()
  @IsIn(TIPOS_DOCUMENTO, { message: 'Elige el tipo de documento.' })
  tipoDocumento?: string;

  @IsOptional()
  @IsString(COMO_TEXTO)
  @MaxLength(12, { message: 'Revisa el número de documento.' })
  numeroDocumento?: string;

  @IsOptional()
  @IsString(COMO_TEXTO)
  @MaxLength(9, { message: 'El celular debe tener 9 dígitos.' })
  celular?: string;
}
