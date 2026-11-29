import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { AusenciaDeReservaUseCase } from '../../aplicacion/ausencia-de-reserva.use-case';
import { CorreccionDeAusenciaDto } from './correccion-de-ausencia.dto';

/** Solo administración corrige una ausencia marcada por error. */
@Controller('reservas/:codigo/ausencia/correccion')
@RequerirPermiso('reservas:corregir-ausencia')
export class CorreccionDeAusenciaController {
  constructor(private readonly ausencia: AusenciaDeReservaUseCase) {}

  @Post()
  @HttpCode(200)
  corregir(
    @Param('codigo') codigo: string,
    @Body() datos: CorreccionDeAusenciaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.ausencia.corregir(codigo, sesion.usuarioId, datos);
  }
}
