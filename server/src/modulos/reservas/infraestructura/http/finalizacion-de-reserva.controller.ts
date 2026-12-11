import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { FinalizarTurnoUseCase } from '../../aplicacion/finalizar-turno.use-case';
import { FinalizacionDeReservaDto } from './finalizacion-de-reserva.dto';

@Controller('recepcion/reservas/:codigo/finalizacion')
@RequerirPermiso('reservas:finalizar')
export class FinalizacionDeReservaController {
  constructor(private readonly finalizar: FinalizarTurnoUseCase) {}

  @Get()
  consultar(@Param('codigo') codigo: string) {
    return this.finalizar.consultar(codigo);
  }

  @Post()
  registrar(
    @Param('codigo') codigo: string,
    @Body() datos: FinalizacionDeReservaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.finalizar.registrar(codigo, sesion.usuarioId, {
      finVisto: datos.finVisto,
      horaManual: datos.finReal,
      liberarTurnos: datos.liberarTurnos,
      liberarDesde: datos.liberarDesde,
    });
  }
}
