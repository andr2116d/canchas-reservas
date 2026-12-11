import { Controller, Get, Param, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { NoEncontradoError } from '../../../../compartido/dominio/dominio.error';
import { idDeRuta } from '../../../../compartido/infraestructura/http/id-de-ruta.pipe';
import {
  RequerirPermiso,
  PermitirTitularInvitado,
  TitularDeLaReserva,
} from '../../../sesiones/api-sesiones';
import {
  type ArchivoDelComprobante,
  VerComprobantesUseCase,
} from '../../aplicacion/ver-comprobantes.use-case';

const ID_DE_COMPROBANTE = idDeRuta(
  () => new NoEncontradoError('Este comprobante no existe.'),
);

/** El archivo para descargar, sin caché y sin que el navegador lo ejecute como página. */
function comoDescarga(
  archivo: ArchivoDelComprobante,
  respuesta: Response,
): StreamableFile {
  respuesta.set({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'",
  });
  return new StreamableFile(archivo.contenido, {
    type: archivo.tipo,
    disposition: `attachment; filename="${archivo.nombre}"`,
  });
}

/** El titular ve las boletas, facturas y notas de crédito de su reserva y las descarga en PDF o XML. */
@Controller('reservas/:codigo/comprobantes')
@RequerirPermiso('reservas:separar')
export class ComprobantesController {
  constructor(private readonly ver: VerComprobantesUseCase) {}

  @Get()
  @PermitirTitularInvitado()
  lista(
    @Param('codigo') codigo: string,
    @TitularDeLaReserva() titularId: number,
  ) {
    return this.ver.deLaReserva(titularId, codigo);
  }

  @Get(':id/pdf')
  @PermitirTitularInvitado()
  async pdf(
    @Param() ruta: { codigo: string },
    @Param('id', ID_DE_COMPROBANTE) id: number,
    @TitularDeLaReserva() titularId: number,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    return comoDescarga(
      await this.ver.descargar(titularId, ruta.codigo, id, 'pdf'),
      respuesta,
    );
  }

  @Get(':id/xml')
  @PermitirTitularInvitado()
  async xml(
    @Param() ruta: { codigo: string },
    @Param('id', ID_DE_COMPROBANTE) id: number,
    @TitularDeLaReserva() titularId: number,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    return comoDescarga(
      await this.ver.descargar(titularId, ruta.codigo, id, 'xml'),
      respuesta,
    );
  }
}
