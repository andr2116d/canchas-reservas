import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  METODOS_DE_PAGO,
  type MetodoDePago,
} from '../../../../compartido/dominio/cobro';
import { CobroDto } from '../../../../compartido/infraestructura/http/cobro.dto';
import type { FormaDeDevolucion } from '../../../cancelacion/api-cancelacion';
import type { FormaDeRecibir } from '../../dominio/cancelacion-del-jugador';

const FORMAS: FormaDeRecibir[] = ['A_SUS_MEDIOS', 'DINERO', 'CREDITO'];
const FORMAS_DEL_RESTO: FormaDeDevolucion[] = ['DINERO', 'CREDITO'];
const SOLES = /^\d{1,7}\.\d{2}$/;

/** Consulta de previsión: cuántos últimos turnos se quieren quitar (1 por defecto). */
export class ConsultaDeRecorteDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Indica un número entero de turnos.' })
  @Min(1, { message: 'Indica al menos 1 turno.' })
  @Max(23, { message: 'La cantidad de turnos no es válida.' })
  cantidad?: number;
}

/** Entrega inmediata en recepción cuando el titular ya está validado. */
export class EntregaEnElActoDto {
  @IsIn(METODOS_DE_PAGO, { message: 'Elige un método de devolución válido.' })
  metodo: MetodoDePago;

  @IsOptional()
  @IsString({ message: 'Ingresa el número de operación.' })
  @MaxLength(80, { message: 'El número de operación es demasiado largo.' })
  numeroOperacion?: string;
}

/** Confirmación del recorte con los importes que se mostraron y el cobro o devolución elegida. */
export class RecorteDeTurnosDto {
  @IsInt({ message: 'Indica cuántos turnos se van a quitar.' })
  @Min(1, { message: 'Indica al menos 1 turno para quitar.' })
  @Max(23, { message: 'La cantidad de turnos no es válida.' })
  cantidad: number;

  @Matches(SOLES, { message: 'Indica el importe a devolver mostrado.' })
  totalADevolver: string;

  @Matches(SOLES, { message: 'Indica el importe retenido mostrado.' })
  retenido: string;

  @IsOptional()
  @IsIn(FORMAS, { message: 'Elige una forma de devolución válida.' })
  forma?: FormaDeRecibir;

  @IsOptional()
  @IsIn(FORMAS_DEL_RESTO, {
    message: 'Elige cómo recibir el resto que no vuelve automático.',
  })
  restoEn?: FormaDeDevolucion;

  @IsOptional()
  @ValidateNested()
  @Type(() => CobroDto)
  cobro?: CobroDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => EntregaEnElActoDto)
  entregaEnElActo?: EntregaEnElActoDto;
}
