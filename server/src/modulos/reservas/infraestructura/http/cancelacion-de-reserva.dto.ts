import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { FormaDeDevolucion } from '../../../cancelacion/api-cancelacion';

const FORMA = { message: 'Elige cómo recibir la devolución.' };
const TOTAL = { message: 'Indica el total que se mostró.' };

/** Lo que confirma el titular; que el total coincida lo revisa el dominio. */
export class CancelacionDeReservaDto {
  @IsOptional()
  @IsIn(['DINERO', 'CREDITO'], FORMA)
  forma?: FormaDeDevolucion;

  @IsString(TOTAL)
  @MaxLength(15, TOTAL)
  totalADevolver: string;
}
