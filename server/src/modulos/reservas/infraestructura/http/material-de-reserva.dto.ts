import { IsInt, Max, Min } from 'class-validator';
import { MAXIMO_ID } from '../../../../compartido/dominio/id';

const ADICIONAL = { message: 'Elige un adicional válido.' };
const CANTIDAD = { message: 'Ingresa una cantidad entera de 1 a 99.' };

export class RegistrarEntregaDto {
  @IsInt(ADICIONAL)
  @Min(1, ADICIONAL)
  @Max(MAXIMO_ID, ADICIONAL)
  adicionalId: number;

  @IsInt(CANTIDAD)
  @Min(1, CANTIDAD)
  @Max(99, CANTIDAD)
  cantidadEntregada: number;
}
