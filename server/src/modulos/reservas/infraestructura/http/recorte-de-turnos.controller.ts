import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import {
  PreverRecorteDeTurnosUseCase,
  RecortarTurnosUseCase,
} from '../../aplicacion/recortar-turnos.use-case';
import {
  ConsultaDeRecorteDto,
  RecorteDeTurnosDto,
} from './recorte-de-turnos.dto';

/** Recepción y administración quitan los últimos turnos sin empezar a pedido del cliente. */
@Controller('recepcion/reservas/:codigo/quitar-turnos')
@RequerirPermiso('reservas:cancelar-en-recepcion')
export class RecorteDeTurnosController {
  constructor(
    private readonly prever: PreverRecorteDeTurnosUseCase,
    private readonly recortar: RecortarTurnosUseCase,
  ) {}

  @Get()
  consultar(
    @Param('codigo') codigo: string,
    @Query() consulta: ConsultaDeRecorteDto,
  ) {
    return this.prever.ejecutar(codigo, consulta.cantidad ?? 1);
  }

  @Post()
  @HttpCode(200)
  confirmar(
    @Param('codigo') codigo: string,
    @Body() datos: RecorteDeTurnosDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.recortar.ejecutar(codigo, sesion.usuarioId, datos);
  }
}
