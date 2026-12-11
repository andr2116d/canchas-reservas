import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { ConsultarTopeDeTurnosUseCase } from '../../aplicacion/consultar-tope-de-turnos.use-case';
import { DefinirTopeDeTurnosUseCase } from '../../aplicacion/definir-tope-de-turnos.use-case';
import { DefinirTopeDeTurnosDto } from './tope-de-turnos.dto';

/** Tope de turnos seguidos por reserva: solo administración lo consulta y lo define. */
@Controller('tope-de-turnos')
@RequerirPermiso('tope-de-turnos:gestionar')
export class TopeDeTurnosController {
  constructor(
    private readonly consultar: ConsultarTopeDeTurnosUseCase,
    private readonly definir: DefinirTopeDeTurnosUseCase,
  ) {}

  @Get()
  vigente() {
    return this.consultar.ejecutar();
  }

  @Put()
  guardar(
    @Body() datos: DefinirTopeDeTurnosDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.definir.ejecutar(datos, sesion.usuarioId);
  }
}
