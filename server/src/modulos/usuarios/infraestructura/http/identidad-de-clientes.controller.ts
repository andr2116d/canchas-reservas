import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { NoEncontradoError } from '../../../../compartido/dominio/dominio.error';
import { idDeRuta } from '../../../../compartido/infraestructura/http/id-de-ruta.pipe';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import {
  CLIENTE_NO_ENCONTRADO,
  ConsultarIdentidadUseCase,
  type IdentidadALaVista,
} from '../../aplicacion/consultar-identidad.use-case';
import { ValidarIdentidadUseCase } from '../../aplicacion/validar-identidad.use-case';
import { ValidacionDeIdentidadDto } from './validacion-de-identidad.dto';

const ID_DE_CLIENTE = idDeRuta(
  () => new NoEncontradoError(CLIENTE_NO_ENCONTRADO),
);

/** Recepción valida la cuenta de un cliente con su documento físico, al hacer su check-in. */
@Controller('recepcion/clientes/:id/identidad')
@RequerirPermiso('reservas:hacer-check-in')
export class IdentidadDeClientesController {
  constructor(
    private readonly consultar: ConsultarIdentidadUseCase,
    private readonly validar: ValidarIdentidadUseCase,
  ) {}

  @Get()
  identidad(
    @Param('id', ID_DE_CLIENTE) id: number,
  ): Promise<IdentidadALaVista> {
    return this.consultar.ejecutar(id);
  }

  @Post('validacion')
  validacion(
    @Param('id', ID_DE_CLIENTE) id: number,
    @Body() datos: ValidacionDeIdentidadDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ): Promise<{ validadaEn: Date }> {
    return this.validar.ejecutar(id, datos, sesion.usuarioId);
  }
}
