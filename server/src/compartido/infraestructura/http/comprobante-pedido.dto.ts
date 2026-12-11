import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

const DOCUMENTO = { message: 'Ingresa el documento para la boleta.' };
const RUC = { message: 'Ingresa el RUC de la empresa.' };
const RAZON_SOCIAL = { message: 'Ingresa la razón social de la empresa.' };
const DIRECCION = { message: 'La dirección fiscal es muy larga.' };

export class DocumentoDeBoletaDto {
  @IsIn(['DNI', 'CARNE_EXTRANJERIA'], DOCUMENTO)
  tipo: string;

  @IsString(DOCUMENTO)
  @MaxLength(12, DOCUMENTO)
  numero: string;
}

/** La empresa a la que va la factura; las reglas de cada dato las revisa el dominio. */
export class FacturaDto {
  @IsString(RUC)
  @MaxLength(20, RUC)
  ruc: string;

  @IsString(RAZON_SOCIAL)
  @MaxLength(200, RAZON_SOCIAL)
  razonSocial: string;

  @IsOptional()
  @IsString(DIRECCION)
  @MaxLength(200, DIRECCION)
  direccion?: string;
}
