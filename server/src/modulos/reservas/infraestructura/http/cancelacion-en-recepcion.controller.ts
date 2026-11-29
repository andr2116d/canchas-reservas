import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import {
  CancelarEnRecepcionUseCase,
  PreverCancelacionEnRecepcionUseCase,
} from '../../aplicacion/cancelar-en-recepcion.use-case';
import {
  CancelacionEnRecepcionDto,
  MotivoDeCancelacionDto,
} from './cancelacion-en-recepcion.dto';

/** Recepción y administración cancelan una reserva a pedido del cliente o por una falla del local. */
@Controller('recepcion/reservas/:codigo/cancelacion')
@RequerirPermiso('reservas:cancelar-en-recepcion')
export class CancelacionEnRecepcionController {
  constructor(
    private readonly prever: PreverCancelacionEnRecepcionUseCase,
    private readonly cancelar: CancelarEnRecepcionUseCase,
  ) {}

  @Get()
  prevision(
    @Param('codigo') codigo: string,
    @Query() { motivo }: MotivoDeCancelacionDto,
  ) {
    return this.prever.ejecutar(codigo, motivo);
  }

  @Post()
  @HttpCode(200)
  confirmar(
    @Param('codigo') codigo: string,
    @Body() pedido: CancelacionEnRecepcionDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.cancelar.ejecutar(codigo, sesion.usuarioId, pedido);
  }
}
