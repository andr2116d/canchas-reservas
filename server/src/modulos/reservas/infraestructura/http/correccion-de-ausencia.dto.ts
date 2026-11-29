import { IsOptional, IsString, MaxLength } from 'class-validator';

/** El largo exacto del motivo lo revisa el dominio; aquí solo se descarta lo que no es texto. */
export class CorreccionDeAusenciaDto {
  @IsOptional()
  @IsString({ message: 'Escribe el motivo de la corrección.' })
  @MaxLength(1000, { message: 'Escribe un motivo de 10 a 300 caracteres.' })
  motivo?: string;
}
