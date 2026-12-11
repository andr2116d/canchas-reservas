import {
  Controller,
  Get,
  Param,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { NoEncontradoError } from '../../../../compartido/dominio/dominio.error';
import { idDeRuta } from '../../../../compartido/infraestructura/http/id-de-ruta.pipe';
import { RequerirPermiso } from '../../../sesiones/api-sesiones';
import {
  type ArchivoDelComprobante,
  VerComprobantesUseCase,
} from '../../aplicacion/ver-comprobantes.use-case';

const ID_DE_COMPROBANTE = idDeRuta(
  () => new NoEncontradoError('Este comprobante no existe.'),
);

function entregarArchivo(
  archivo: ArchivoDelComprobante,
  respuesta: Response,
  enLinea: boolean,
): StreamableFile {
  respuesta.set({
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'",
  });
  const modo = enLinea ? 'inline' : 'attachment';
  return new StreamableFile(archivo.contenido, {
    type: archivo.tipo,
    disposition: `${modo}; filename="${archivo.nombre}"`,
  });
}

/** Comprobantes de una reserva para imprimir o descargar desde recepción y administración. */
@Controller('recepcion/reservas/:codigo/comprobantes')
@RequerirPermiso('agenda:consultar')
export class ComprobantesDeRecepcionController {
  constructor(private readonly ver: VerComprobantesUseCase) {}

  @Get()
  lista(@Param('codigo') codigo: string) {
    return this.ver.deLaReservaParaPersonal(codigo);
  }

  @Get(':id/pdf')
  async pdf(
    @Param() ruta: { codigo: string },
    @Param('id', ID_DE_COMPROBANTE) id: number,
    @Query('imprimir') imprimir: string | undefined,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const archivo = await this.ver.descargarParaPersonal(ruta.codigo, id, 'pdf');
    return entregarArchivo(archivo, respuesta, imprimir === '1');
  }

  @Get(':id/xml')
  async xml(
    @Param() ruta: { codigo: string },
    @Param('id', ID_DE_COMPROBANTE) id: number,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const archivo = await this.ver.descargarParaPersonal(ruta.codigo, id, 'xml');
    return entregarArchivo(archivo, respuesta, false);
  }
}
