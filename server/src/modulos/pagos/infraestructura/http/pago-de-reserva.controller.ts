import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { leerEntero } from '../../../../compartido/infraestructura/configuracion/configuracion';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { AutenticarPagoUseCase } from '../../aplicacion/autenticar-pago.use-case';
import { ConsultarPagoUseCase } from '../../aplicacion/consultar-pago.use-case';
import { DejarAutenticacionUseCase } from '../../aplicacion/dejar-autenticacion.use-case';
import { PagarReservaUseCase } from '../../aplicacion/pagar-reserva.use-case';
import { AutenticacionDePagoDto } from './autenticacion-de-pago.dto';
import { PagoDeReservaDto } from './pago-de-reserva.dto';

// Frena a quien prueba tarjetas una tras otra: 10 cobros cada 10 minutos desde una IP por defecto.
const COBROS_POR_IP = 10;
const LIMITE_DE_COBROS = {
  default: {
    limit: () => leerEntero(process.env, 'LIMITE_COBROS_POR_IP', COBROS_POR_IP),
    ttl: 10 * 60 * 1000,
  },
};

/**
 * El titular ve lo que falta pagar y paga una parte de su reserva en línea. Si su banco pide
 * verificar la tarjeta, la verifica y se vuelve a pedir el cobro, o lo deja.
 */
@Controller('reservas/:codigo/pago')
@RequerirPermiso('reservas:separar')
export class PagoDeReservaController {
  constructor(
    private readonly consultar: ConsultarPagoUseCase,
    private readonly pagar: PagarReservaUseCase,
    private readonly autenticar: AutenticarPagoUseCase,
    private readonly dejar: DejarAutenticacionUseCase,
  ) {}

  @Get()
  vista(
    @Param('codigo') codigo: string,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.consultar.ejecutar(sesion.usuarioId, codigo);
  }

  @Post()
  @HttpCode(200)
  @Throttle(LIMITE_DE_COBROS)
  cobrar(
    @Param('codigo') codigo: string,
    @Body() pedido: PagoDeReservaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.pagar.ejecutar(sesion.usuarioId, codigo, pedido);
  }

  @Post('autenticacion')
  @HttpCode(200)
  @Throttle(LIMITE_DE_COBROS)
  cobrarConAutenticacion(
    @Param('codigo') codigo: string,
    @Body() pedido: AutenticacionDePagoDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.autenticar.ejecutar(sesion.usuarioId, codigo, pedido);
  }

  @Delete('autenticacion')
  dejarAutenticacion(
    @Param('codigo') codigo: string,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.dejar.ejecutar(sesion.usuarioId, codigo);
  }
}
