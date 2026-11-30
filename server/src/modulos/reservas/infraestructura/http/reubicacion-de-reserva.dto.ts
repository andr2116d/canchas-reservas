import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

const CANCHA = { message: 'Elige la cancha a la que pasa la reserva.' };
const MOTIVO = { message: 'Escribe un motivo de 10 a 300 caracteres.' };

/** El largo exacto del motivo lo revisa el dominio; aquí solo se descarta lo que no es del tipo esperado. */
export class ReubicacionDeReservaDto {
  @IsOptional()
  @IsInt(CANCHA)
  @Min(1, CANCHA)
  canchaId?: number;

  @IsOptional()
  @IsString(MOTIVO)
  @MaxLength(1000, MOTIVO)
  motivo?: string;
}
