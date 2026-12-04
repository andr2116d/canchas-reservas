import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { FormaDeDevolucion } from '../../../cancelacion/api-cancelacion';
import type { FormaDeRecibir } from '../../dominio/cancelacion-del-jugador';

const FORMA = { message: 'Elige cómo recibir la devolución.' };
const RESTO = {
  message:
    'Elige si lo que no vuelve a su medio va como crédito o en recepción.',
};
const TOTAL = { message: 'Indica el total que se mostró.' };

/** Lo que confirma el titular; que el total coincida lo revisa el dominio. */
export class CancelacionDeReservaDto {
  @IsOptional()
  @IsIn(['A_SUS_MEDIOS', 'DINERO', 'CREDITO'], FORMA)
  forma?: FormaDeRecibir;

  @IsOptional()
  @IsIn(['DINERO', 'CREDITO'], RESTO)
  restoEn?: FormaDeDevolucion;

  @IsString(TOTAL)
  @MaxLength(15, TOTAL)
  totalADevolver: string;
}
