import { Controller, Get, Header, Param, Post } from '@nestjs/common';
import { NoEncontradoError } from '../../../../compartido/dominio/dominio.error';
import { idDeRuta } from '../../../../compartido/infraestructura/http/id-de-ruta.pipe';
import { ReintentarComprobanteUseCase } from '../../../comprobantes/api-comprobantes';
import { ReintentarDevolucionEnLineaUseCase } from '../../../pagos/api-pagos';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { IncidenciasDeCajaService } from '../../aplicacion/incidencias-de-caja.service';

const ID_DE_DEVOLUCION = idDeRuta(
  () => new NoEncontradoError('No se encontró esa devolución en línea.'),
);
const ID_DE_COMPROBANTE = idDeRuta(
  () => new NoEncontradoError('No se encontró ese comprobante.'),
);

@Controller('administracion/caja/incidencias')
@RequerirPermiso('caja:administrar')
export class IncidenciasDeCajaController {
  constructor(
    private readonly incidencias: IncidenciasDeCajaService,
    private readonly reintentarDevolucion: ReintentarDevolucionEnLineaUseCase,
    private readonly reintentarComprobante: ReintentarComprobanteUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar() {
    return this.incidencias.listar();
  }

  @Post('devoluciones/:id/reintento')
  @Header('Cache-Control', 'no-store')
  reintentarUnaDevolucion(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Param('id', ID_DE_DEVOLUCION) id: number,
  ) {
    return this.reintentarDevolucion.ejecutar(id, sesion.usuarioId);
  }

  @Post('comprobantes/:id/reintento')
  @Header('Cache-Control', 'no-store')
  reintentarUnComprobante(
    @SesionDeLaSolicitud() sesion: SesionValida,
    @Param('id', ID_DE_COMPROBANTE) id: number,
  ) {
    return this.reintentarComprobante.ejecutar(id, sesion.usuarioId);
  }
}
