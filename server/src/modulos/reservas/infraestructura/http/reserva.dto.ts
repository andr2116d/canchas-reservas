import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MAXIMO_ID } from '../../../../compartido/dominio/id';

const CANCHA = { message: 'Elige una cancha del mapa.' };
const FECHA = { message: 'Elige una fecha del mapa.' };
const HORA = { message: 'Elige un turno del mapa.' };
const MONTO = { message: 'Ingresa el monto en soles.' };
const MATERIAL = { message: 'Elige el material de la lista.' };
const TURNOS = { message: 'Elige cuántos turnos seguidos, de 1 a 24.' };

/** Consulta de `GET /api/reservas`: la página del historial; su rango lo valida el caso de uso. */
export class MisReservasDto {
  @IsOptional()
  @IsString({ message: 'Elige una página del historial.' })
  @MaxLength(10, { message: 'Elige una página del historial.' })
  pagina?: string;
}

/** Consulta de `GET /api/reservas/resumen`: el turno tal como se eligió en el mapa. */
export class ResumenDeReservaDto {
  @IsString(CANCHA)
  @Matches(/^\d{1,10}$/, CANCHA)
  canchaId: string;

  @IsString(FECHA)
  @MaxLength(10, FECHA)
  fecha: string;

  @IsString(HORA)
  @MaxLength(5, HORA)
  desde: string;

  /** Cuántos turnos seguidos desde `desde`; uno si no se indica. */
  @IsOptional()
  @IsString(TURNOS)
  @Matches(/^([1-9]|1\d|2[0-4])$/, TURNOS)
  turnos?: string;
}

/** Cuerpo de `POST /api/reservas`: el turno, los montos que se mostraron y el material pedido. */
export class TurnoConMontosDto {
  @IsInt(CANCHA)
  @Min(1, CANCHA)
  @Max(MAXIMO_ID, CANCHA)
  canchaId: number;

  @IsString(FECHA)
  @MaxLength(10, FECHA)
  fecha: string;

  @IsString(HORA)
  @MaxLength(5, HORA)
  desde: string;

  /** Cuántos turnos seguidos desde `desde`; uno si no se indica. */
  @IsOptional()
  @IsInt(TURNOS)
  @Min(1, TURNOS)
  @Max(24, TURNOS)
  turnos?: number;

  /** El total de los turnos, como se mostró. */
  @IsString(MONTO)
  @MaxLength(12, MONTO)
  precio: string;

  @IsString(MONTO)
  @MaxLength(12, MONTO)
  adelanto: string;
}

export class SepararTurnoDto extends TurnoConMontosDto {
  @IsArray(MATERIAL)
  @ArrayMaxSize(20, MATERIAL)
  @IsInt({ each: true, ...MATERIAL })
  @Min(1, { each: true, ...MATERIAL })
  @Max(MAXIMO_ID, { each: true, ...MATERIAL })
  adicionales: number[];
}
