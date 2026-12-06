import { IsOptional, IsString } from 'class-validator';
import { COMO_TEXTO } from './datos-personales.dto';

/** Cuerpo de `POST /api/consultas-de-dni`. */
export class ConsultaDeDniDto {
  @IsString(COMO_TEXTO)
  dni: string;

  @IsOptional()
  @IsString(COMO_TEXTO)
  desafio?: string;
}
