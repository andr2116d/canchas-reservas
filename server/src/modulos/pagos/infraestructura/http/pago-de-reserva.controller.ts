import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { leerEntero } from '../../../../compartido/infraestructura/configuracion/configuracion';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { ConsultarPagoUseCase } from '../../aplicacion/consultar-pago.use-case';
import { PagarReservaUseCase } from '../../aplicacion/pagar-reserva.use-case';
import { PagoDeReservaDto } from './pago-de-reserva.dto';

// Frena a quien prueba tarjetas una tras otra: 10 cobros cada 10 minutos desde una IP por defecto.
const COBROS_POR_IP = 10;
const LIMITE_DE_COBROS = {
  default: {
    limit: () => leerEntero(process.env, 'LIMITE_COBROS_POR_IP', COBROS_POR_IP),
    ttl: 10 * 60 * 1000,
  },
};

/** El titular ve lo que falta pagar y paga una parte de su reserva en línea. */
@Controller('reservas/:codigo/pago')
@RequerirPermiso('reservas:separar')
export class PagoDeReservaController {
  constructor(
    private readonly consultar: ConsultarPagoUseCase,
    private readonly pagar: PagarReservaUseCase,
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
}
