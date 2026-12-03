import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { ConsultarDatosDelLocalUseCase } from '../../aplicacion/consultar-datos-del-local.use-case';
import { DefinirDatosDelLocalUseCase } from '../../aplicacion/definir-datos-del-local.use-case';
import { DefinirDatosDelLocalDto } from './datos-del-local.dto';

/** Datos del local (identidad del proveedor): solo administración los consulta y los define. */
@Controller('datos-del-local')
@RequerirPermiso('datos-del-local:gestionar')
export class DatosDelLocalController {
  constructor(
    private readonly consultar: ConsultarDatosDelLocalUseCase,
    private readonly definir: DefinirDatosDelLocalUseCase,
  ) {}

  @Get()
  vigentes() {
    return this.consultar.ejecutar();
  }

  @Put()
  guardar(
    @Body() datos: DefinirDatosDelLocalDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.definir.ejecutar(datos, sesion.usuarioId);
  }
}
