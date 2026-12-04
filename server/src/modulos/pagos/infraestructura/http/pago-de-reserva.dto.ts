import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  MEDIOS_EN_LINEA,
  type MedioEnLinea,
  OBJETIVOS_DEL_PAGO,
  type ObjetivoDelPago,
} from '../../dominio/plan-de-pago';

const OBJETIVO = { message: 'Elige si pagas el adelanto o el total.' };
const MEDIO = { message: 'Elige cómo pagar: tarjeta, Yape o QR.' };
const MONTO = { message: 'Ingresa el monto en soles, por ejemplo 50 o 49.90.' };
const TOKEN = { message: 'Vuelve a ingresar los datos del pago.' };
const ACEPTA = { message: 'Acepta la regla de cancelación de esta reserva.' };
const VERSION = { message: 'Recarga la página y revisa las condiciones.' };
const CORREO = { message: 'El correo no tiene un formato válido.' };
const DISPOSITIVO = { message: 'Recarga la página y vuelve a pagar.' };

/** Una parte del pago. Los datos de la tarjeta nunca llegan: solo el token de la pasarela. */
export class PagoDeReservaDto {
  @IsIn(OBJETIVOS_DEL_PAGO, OBJETIVO)
  objetivo: ObjetivoDelPago;

  @IsIn(MEDIOS_EN_LINEA, MEDIO)
  medio: MedioEnLinea;

  @IsString(MONTO)
  @MaxLength(15, MONTO)
  monto: string;

  @IsString(TOKEN)
  @MaxLength(200, TOKEN)
  token: string;

  @IsBoolean(ACEPTA)
  aceptaCondiciones: boolean;

  @IsString(VERSION)
  @MaxLength(20, VERSION)
  versionDeCondiciones: string;

  /** La huella del dispositivo para que el banco verifique la tarjeta. */
  @IsOptional()
  @Matches(/^[A-Za-z0-9-]{1,100}$/, DISPOSITIVO)
  dispositivo?: string;

  /** Otro correo solo para este pago; el formato y el largo los revisa el dominio. */
  @IsOptional()
  @IsString(CORREO)
  @MaxLength(254, CORREO)
  correo?: string;
}
