import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAXIMO_ID } from '../../../../compartido/dominio/id';
import {
  DECISIONES_DEL_CARGO,
  type DatosDeDevolucion,
} from '../../aplicacion/preparar-devolucion-de-material';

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

class ConteoDeMaterialDevueltoDto {
  @IsInt(ADICIONAL)
  @Min(1, ADICIONAL)
  @Max(MAXIMO_ID, ADICIONAL)
  adicionalId: number;

  @IsInt()
  @Min(0)
  @Max(99)
  devueltasEnBuenEstado: number;

  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'La nota admite hasta 200 caracteres.' })
  nota?: string | null;
}

export class RegistrarDevolucionDto implements DatosDeDevolucion {
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ConteoDeMaterialDevueltoDto)
  materiales: ConteoDeMaterialDevueltoDto[];

  @IsOptional()
  @IsIn(DECISIONES_DEL_CARGO)
  decisionDelCargo?: DatosDeDevolucion['decisionDelCargo'];
}
