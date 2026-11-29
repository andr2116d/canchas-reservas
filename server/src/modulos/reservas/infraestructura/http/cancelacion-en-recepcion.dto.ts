import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import type { MotivoDeCancelacion } from '../../dominio/cancelacion-del-jugador';
import { CancelacionDeReservaDto } from './cancelacion-de-reserva.dto';

const MOTIVOS = ['A_PEDIDO_DEL_CLIENTE', 'FALLA_DEL_LOCAL'];
const MOTIVO = { message: 'Elige el motivo de la cancelación.' };
const DESCRIPCION = {
  message: 'Describe la falla del local en 10 a 300 caracteres.',
};

/** Consulta de la previsión: con qué motivo se cancelaría. */
export class MotivoDeCancelacionDto {
  @IsIn(MOTIVOS, MOTIVO)
  motivo: MotivoDeCancelacion;
}

/** Lo que confirma el personal; el largo exacto de la descripción lo revisa el dominio. */
export class CancelacionEnRecepcionDto extends CancelacionDeReservaDto {
  @IsIn(MOTIVOS, MOTIVO)
  motivo: MotivoDeCancelacion;

  @IsOptional()
  @IsString(DESCRIPCION)
  @MaxLength(1000, DESCRIPCION)
  descripcion?: string;
}
