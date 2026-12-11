import { IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { FORMATO_DE_LA_CLAVE } from '../../../reserva-invitada/api-reserva-invitada';
import { SepararTurnoDto } from './reserva.dto';

export class PedirCodigoDeInvitadoDto {
  @IsString({ message: 'Ingresa el correo.' })
  @MaxLength(254, { message: 'Revisa el correo.' })
  correo: string;

  @IsString({ message: 'Completa la verificación.' })
  @MaxLength(8192, { message: 'Vuelve a completar la verificación.' })
  desafio: string;
}

export class VerificarCodigoDeInvitadoDto {
  @IsUUID('4', { message: 'Pide un nuevo código de verificación.' })
  id: string;

  @IsString({ message: 'Ingresa el código del correo.' })
  @Matches(/^\d{6}$/, { message: 'Ingresa los seis dígitos del código.' })
  codigo: string;
}

export class AbrirReservaInvitadaDto {
  @IsString({ message: 'Abre el enlace original de la reserva.' })
  @Matches(FORMATO_DE_LA_CLAVE, { message: 'Abre el enlace original de la reserva.' })
  clave: string;
}

export class SepararComoInvitadoDto extends SepararTurnoDto {
  @IsString({ message: 'Ingresa los nombres.' })
  @MaxLength(100, { message: 'Revisa los nombres.' })
  nombres: string;

  @IsString({ message: 'Ingresa los apellidos.' })
  @MaxLength(100, { message: 'Revisa los apellidos.' })
  apellidos: string;

  @IsString({ message: 'Ingresa el celular.' })
  @MaxLength(20, { message: 'Revisa el celular.' })
  celular: string;

  @IsString({ message: 'Ingresa la fecha de nacimiento.' })
  @MaxLength(10, { message: 'Revisa la fecha de nacimiento.' })
  fechaNacimiento: string;

  @IsString({ message: 'Acepta los términos y la política de privacidad.' })
  @MaxLength(20, { message: 'Recarga la página y revisa los términos.' })
  versionLegalAceptada: string;
}
