import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import type { Response } from 'express';
import { NoEncontradoError } from '../../../../compartido/dominio/dominio.error';
import { idDeRuta } from '../../../../compartido/infraestructura/http/id-de-ruta.pipe';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { SubirEvidenciaUseCase } from '../../aplicacion/subir-evidencia.use-case';
import { VerEvidenciaUseCase } from '../../aplicacion/ver-evidencia.use-case';

const ID_DE_PAGO = idDeRuta(
  () => new NoEncontradoError('Este cobro no existe.'),
);

class SubirEvidenciaDto {
  @IsString({ message: 'Sube la captura del comprobante de pago.' })
  @MinLength(1, { message: 'Sube la captura del comprobante de pago.' })
  @MaxLength(3_200_000, {
    message: 'La captura supera el tamaño máximo de 2 MB.',
  })
  imagenBase64: string;
}

/** Carga y consulta segura de capturas de pagos con billetera digital para el personal. */
@Controller('recepcion')
@RequerirPermiso('agenda:consultar')
export class EvidenciasDePagoController {
  constructor(
    private readonly subir: SubirEvidenciaUseCase,
    private readonly ver: VerEvidenciaUseCase,
  ) {}

  @Post('evidencias-de-pago')
  cargar(
    @Body() datos: SubirEvidenciaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.subir.ejecutar(sesion.usuarioId, datos.imagenBase64);
  }

  @Get('pagos/:id/evidencia')
  async descargar(
    @Param('id', ID_DE_PAGO) id: number,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const archivo = await this.ver.dePago(id);
    respuesta.set({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    });
    return new StreamableFile(archivo.contenido, {
      type: archivo.mime,
      disposition: `inline; filename="${archivo.nombre}"`,
    });
  }
}
