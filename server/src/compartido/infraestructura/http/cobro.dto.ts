import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  type CobroSolicitado,
  METODOS_DE_PAGO,
  type MetodoDePago,
} from '../../dominio/cobro';
import { MAXIMO_ID } from '../../dominio/id';
import { DocumentoDeBoletaDto, FacturaDto } from './comprobante-pedido.dto';

/** Un cobro o una devolución en recepción: monto, método, operación, evidencia y comprobante. */
export class CobroDto implements CobroSolicitado {
  @IsOptional()
  @IsString({ message: 'Ingresa el monto en soles.' })
  @MaxLength(15, { message: 'Ingresa el monto en soles.' })
  monto?: string;

  @IsOptional()
  @IsIn(METODOS_DE_PAGO, { message: 'Elige efectivo, Yape o Plin.' })
  metodo?: MetodoDePago;

  @IsOptional()
  @IsString({ message: 'Ingresa el número de operación.' })
  @MaxLength(120, {
    message: 'El número de operación debe tener como máximo 120 caracteres.',
  })
  numeroOperacion?: string;

  /** Evidencia fotográfica cifrada en S3, obligatoria para cobros con Yape o Plin en recepción. */
  @IsOptional()
  @IsInt({ message: 'Sube la captura del comprobante de pago.' })
  @Min(1, { message: 'Sube la captura del comprobante de pago.' })
  @Max(MAXIMO_ID, { message: 'Sube la captura del comprobante de pago.' })
  evidenciaId?: number;

  @ValidateIf((_pedido, valor: unknown) => valor !== undefined)
  @IsBoolean({ message: 'Elige un tipo de comprobante válido.' })
  boletaSinDocumento?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => DocumentoDeBoletaDto)
  documentoDeBoleta?: DocumentoDeBoletaDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => FacturaDto)
  factura?: FacturaDto;
}
