import {
  CONTACTOS_AUTORIZABLES,
  type PedidoEnRecepcion,
} from '../aplicacion/vinculaciones.port';
import { TIPOS_DOCUMENTO } from '../../../compartido/dominio/documento-identidad.value-object';
import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  Equals,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../sesiones/api-sesiones';
import { VincularReservasUseCase } from '../aplicacion/vincular-reservas.use-case';
import type { CanalDelCodigo } from '../dominio/vinculacion';

class EnviarCodigoDto {
  @IsIn(['WHATSAPP', 'CORREO'], { message: 'Elige WhatsApp o correo.' })
  canal!: CanalDelCodigo;

  @IsString({ message: 'Ingresa el contacto que se dejó al reservar.' })
  @MinLength(3, { message: 'Ingresa el contacto que se dejó al reservar.' })
  @MaxLength(254, { message: 'El contacto supera el largo permitido.' })
  contacto!: string;
}

class ConfirmarCodigoDto {
  @Matches(/^[0-9]{6}$/, { message: 'Escribe los seis dígitos del código.' })
  codigo!: string;
}

class AutorizarVinculacionDto {
  @Matches(/^[A-F0-9]{16}$/, {
    message: 'Escribe la clave que aparece en Mis reservas.',
  })
  clave!: string;

  @IsIn([...TIPOS_DOCUMENTO], { message: 'Elige el tipo de documento.' })
  tipoDocumento!: string;

  @Matches(/^[A-Z0-9]{8,12}$/i, {
    message: 'Escribe el número del documento físico.',
  })
  numeroDocumento!: string;

  @IsIn([...CONTACTOS_AUTORIZABLES], {
    message: 'Elige cómo se comprobará la titularidad.',
  })
  contacto!: PedidoEnRecepcion['contacto'];

  @Equals(true, { message: 'Confirma que comparaste el documento físico.' })
  documentoFisicoConfirmado!: true;
}

@Controller('vinculaciones-de-reservas')
@RequerirPermiso('panel:jugador')
export class VinculacionesDelJugadorController {
  constructor(private readonly vincular: VincularReservasUseCase) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  estado(@SesionDeLaSolicitud() sesion: SesionValida) {
    return this.vincular.estado(sesion.usuarioId);
  }

  @Post('pedidos')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 8, ttl: 60 * 60 * 1000 } })
  abrir(@SesionDeLaSolicitud() sesion: SesionValida) {
    return this.vincular.abrir(sesion.usuarioId);
  }

  @Post('codigos')
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 60 * 60 * 1000 } })
  enviar(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Body() datos: EnviarCodigoDto,
  ) {
    return this.vincular.enviar(sesion.usuarioId, datos.canal, datos.contacto);
  }

  @Post('confirmacion')
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 10 * 60 * 1000 } })
  confirmar(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Body() datos: ConfirmarCodigoDto,
  ) {
    return this.vincular.confirmar(sesion.usuarioId, datos.codigo);
  }
}

@Controller('recepcion/vinculaciones-de-reservas')
@RequerirPermiso('reservas:hacer-check-in')
export class VinculacionesDeRecepcionController {
  constructor(private readonly vincular: VincularReservasUseCase) {}

  @Post()
  @HttpCode(204)
  @Throttle({ default: { limit: 20, ttl: 60 * 60 * 1000 } })
  autorizar(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Body() datos: AutorizarVinculacionDto,
  ) {
    return this.vincular.autorizar(datos, sesion.usuarioId);
  }
}
