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
  PermitirTitularInvitado,
  TitularDeLaReserva,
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
  @PermitirTitularInvitado()
  vista(
    @Param('codigo') codigo: string,
    @TitularDeLaReserva() titularId: number,
  ) {
    return this.consultar.ejecutar(titularId, codigo);
  }

  @Post()
  @PermitirTitularInvitado()
  @HttpCode(200)
  @Throttle(LIMITE_DE_COBROS)
  cobrar(
    @Param('codigo') codigo: string,
    @Body() pedido: PagoDeReservaDto,
    @TitularDeLaReserva() titularId: number,
  ) {
    return this.pagar.ejecutar(titularId, codigo, pedido);
  }

  @Post('autenticacion')
  @PermitirTitularInvitado()
  @HttpCode(200)
  @Throttle(LIMITE_DE_COBROS)
  cobrarConAutenticacion(
    @Param('codigo') codigo: string,
    @Body() pedido: AutenticacionDePagoDto,
    @TitularDeLaReserva() titularId: number,
  ) {
    return this.autenticar.ejecutar(titularId, codigo, pedido);
  }

  @Delete('autenticacion')
  @PermitirTitularInvitado()
  dejarAutenticacion(
    @Param('codigo') codigo: string,
    @TitularDeLaReserva() titularId: number,
  ) {
    return this.dejar.ejecutar(titularId, codigo);
  }
}
