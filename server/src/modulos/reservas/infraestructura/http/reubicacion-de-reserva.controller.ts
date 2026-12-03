import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { ReubicarReservaUseCase } from '../../aplicacion/reubicar-reserva.use-case';
import { ReubicacionDeReservaDto } from './reubicacion-de-reserva.dto';

/** Solo recepción pasa una reserva afectada por una falla a otra cancha del mismo tipo. */
@Controller('recepcion/reservas/:codigo/reubicacion')
@RequerirPermiso('reservas:reubicar')
export class ReubicacionDeReservaController {
  constructor(private readonly reubicar: ReubicarReservaUseCase) {}

  @Get()
  opciones(@Param('codigo') codigo: string) {
    return this.reubicar.consultar(codigo);
  }

  @Post()
  @HttpCode(200)
  confirmar(
    @Param('codigo') codigo: string,
    @Body() datos: ReubicacionDeReservaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.reubicar.reubicar(codigo, sesion.usuarioId, datos);
  }
}
