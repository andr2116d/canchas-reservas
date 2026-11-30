import { IsString, Length } from 'class-validator';

export class PedirRecuperacionDto {
  @IsString({ message: 'Ingresa el correo.' })
  @Length(1, 254, { message: 'Ingresa el correo.' })
  correo: string;
}

export class CambiarConEnlaceDto {
  @IsString({ message: 'Este enlace ya no sirve. Pide uno nuevo.' })
  @Length(1, 200, { message: 'Este enlace ya no sirve. Pide uno nuevo.' })
  codigo: string;

  @IsString({ message: 'Ingresa la nueva contraseña.' })
  @Length(1, 64, {
    message: 'La contraseña no puede tener más de 64 caracteres.',
  })
  contrasena: string;
}
