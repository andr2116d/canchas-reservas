import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { AusenciaDeReservaUseCase } from '../../aplicacion/ausencia-de-reserva.use-case';

/** Recepción y administración marcan que el titular no llegó. */
@Controller('reservas/:codigo/ausencia')
@RequerirPermiso('reservas:marcar-ausente')
export class AusenciaDeReservaController {
  constructor(private readonly ausencia: AusenciaDeReservaUseCase) {}

  @Get()
  consultar(
    @Param('codigo') codigo: string,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.ausencia.consultar(codigo, sesion.rol === 'ADMINISTRADOR');
  }

  @Post()
  @HttpCode(200)
  marcar(
    @Param('codigo') codigo: string,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.ausencia.marcar(codigo, sesion.usuarioId);
  }
}
