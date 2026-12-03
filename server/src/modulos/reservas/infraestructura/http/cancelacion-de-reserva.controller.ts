import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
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
  prevision(
    @Param('codigo') codigo: string,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.prever.ejecutar(sesion.usuarioId, codigo);
  }

  @Post()
  @HttpCode(200)
  confirmar(
    @Param('codigo') codigo: string,
    @Body() pedido: CancelacionDeReservaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.cancelar.ejecutar(sesion.usuarioId, codigo, pedido);
  }
}
