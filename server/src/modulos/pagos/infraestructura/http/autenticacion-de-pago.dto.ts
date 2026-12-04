import { Type } from 'class-transformer';
import {
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

const VERIFICACION = {
  message: 'La verificación del banco llegó incompleta. Vuelve a pagar.',
};
const TOKEN = { message: 'Vuelve a ingresar los datos del pago.' };
const CORREO = { message: 'El correo no tiene un formato válido.' };
const DISPOSITIVO = { message: 'Recarga la página y vuelve a pagar.' };
// Lo que devuelve el banco: letras, números, puntos, guiones y el relleno de base64.
const VALOR_DEL_BANCO = /^[A-Za-z0-9.+/=_-]{1,128}$/;

/** Lo que respondió el banco al verificar la tarjeta (3DS). */
export class AutenticacionDelBancoDto {
  @Matches(VALOR_DEL_BANCO, VERIFICACION)
  eci: string;

  @Matches(VALOR_DEL_BANCO, VERIFICACION)
  xid: string;

  @Matches(VALOR_DEL_BANCO, VERIFICACION)
  cavv: string;

  @Matches(VALOR_DEL_BANCO, VERIFICACION)
  protocolVersion: string;

  @Matches(VALOR_DEL_BANCO, VERIFICACION)
  directoryServerTransactionId: string;
}

/** El cobro con tarjeta otra vez, con el mismo token y la verificación del banco. */
export class AutenticacionDePagoDto {
  @IsString(TOKEN)
  @MaxLength(200, TOKEN)
  token: string;

  @IsOptional()
  @Matches(/^[A-Za-z0-9-]{1,100}$/, DISPOSITIVO)
  dispositivo?: string;

  @IsObject(VERIFICACION)
  @ValidateNested(VERIFICACION)
  @Type(() => AutenticacionDelBancoDto)
  autenticacion: AutenticacionDelBancoDto;

  /** Otro correo solo para este pago; el formato y el largo los revisa el dominio. */
  @IsOptional()
  @IsString(CORREO)
  @MaxLength(254, CORREO)
  correo?: string;
}
