import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class ConciliarCajaDto {
  @IsString({ message: 'Ingresa el efectivo contado.' })
  @Matches(/^\d{1,5}(?:[.,]\d{1,2})?$/, {
    message: 'Ingresa un monto de 0 a 99 999.99 soles con hasta dos decimales.',
  })
  efectivoContado!: string;

  @IsOptional()
  @IsString({ message: 'Escribe la observación como texto.' })
  @MaxLength(300, { message: 'La observación permite hasta 300 caracteres.' })
  observacion?: string;
}

export class CerrarCajaDto extends ConciliarCajaDto {
  @Matches(/^[a-f0-9]{64}$/, {
    message: 'Vuelve a consultar el resumen de caja.',
  })
  version!: string;
}

export class ReabrirCajaDto {
  @IsString({ message: 'Ingresa el motivo de reapertura.' })
  @Matches(/\S/, { message: 'Ingresa el motivo de reapertura.' })
  motivo!: string;
}

export class FiltrosDeCajaDto {
  @IsOptional()
  @IsString({ message: 'Elige una persona válida.' })
  titular?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Elige una fecha inicial válida.',
  })
  @IsDateString(
    { strict: true },
    { message: 'Elige una fecha inicial válida.' },
  )
  desde?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Elige una fecha final válida.' })
  @IsDateString({ strict: true }, { message: 'Elige una fecha final válida.' })
  hasta?: string;

  @IsOptional()
  @IsString({ message: 'Elige una página válida.' })
  pagina?: string;
}

export class FiltrosDePagosDigitalesDto {
  @IsOptional()
  @IsIn(['PENDIENTE', 'VERIFICADO', 'OBSERVADO'], {
    message: 'Elige un estado de verificación válido.',
  })
  estado?: 'PENDIENTE' | 'VERIFICADO' | 'OBSERVADO';

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Elige una fecha inicial válida.',
  })
  @IsDateString(
    { strict: true },
    { message: 'Elige una fecha inicial válida.' },
  )
  desde?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Elige una fecha final válida.' })
  @IsDateString({ strict: true }, { message: 'Elige una fecha final válida.' })
  hasta?: string;

  @IsOptional()
  @IsString({ message: 'Elige una página válida.' })
  pagina?: string;
}

export class VerificarPagoDigitalDto {
  @IsIn(['VERIFICADO', 'OBSERVADO'], {
    message: 'Elige si el pago quedó verificado u observado.',
  })
  estado!: 'VERIFICADO' | 'OBSERVADO';

  @IsOptional()
  @IsString({ message: 'Escribe la observación como texto.' })
  @MaxLength(300, { message: 'La observación permite hasta 300 caracteres.' })
  observacion?: string;
}
