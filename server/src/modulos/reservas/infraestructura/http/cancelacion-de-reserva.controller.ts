import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  PermitirTitularInvitado,
  RequerirPermiso,
  TitularDeLaReserva,
} from '../../../sesiones/api-sesiones';
import { CancelarMiReservaUseCase } from '../../aplicacion/cancelar-mi-reserva.use-case';
import { PreverCancelacionUseCase } from '../../aplicacion/prever-cancelacion.use-case';
import { CancelacionDeReservaDto } from './cancelacion-de-reserva.dto';

/** El titular ve qué pasaría si cancela y confirma la cancelación de su reserva. */
@Controller('reservas/:codigo/cancelacion')
@RequerirPermiso('reservas:separar')
export class CancelacionDeReservaController {
  constructor(
    private readonly prever: PreverCancelacionUseCase,
    private readonly cancelar: CancelarMiReservaUseCase,
  ) {}

  @Get()
  @PermitirTitularInvitado()
  prevision(
    @Param('codigo') codigo: string,
    @TitularDeLaReserva() titularId: number,
  ) {
    return this.prever.ejecutar(titularId, codigo);
  }

  @Post()
  @PermitirTitularInvitado()
  @HttpCode(200)
  confirmar(
    @Param('codigo') codigo: string,
    @Body() pedido: CancelacionDeReservaDto,
    @TitularDeLaReserva() titularId: number,
  ) {
    return this.cancelar.ejecutar(titularId, codigo, pedido);
  }
}
