import {
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  RequerirPermiso,
  PermitirTitularInvitado,
  TitularDeLaReserva,
} from '../../../sesiones/api-sesiones';
import { ImagenDelQrUseCase } from '../../aplicacion/imagen-del-qr.use-case';
import { VerificarQrUseCase } from '../../aplicacion/verificar-qr.use-case';

// La pantalla pregunta por el QR mientras espera: unas 20 veces por minuto como máximo.
const LIMITE_DE_VERIFICACIONES = { default: { limit: 20, ttl: 60 * 1000 } };

/** El titular ve el QR de su reserva y pregunta si ya se pagó. */
@Controller('reservas/:codigo/pago/qr')
@RequerirPermiso('reservas:separar')
export class PagoConQrController {
  constructor(
    private readonly imagenDelQr: ImagenDelQrUseCase,
    private readonly verificarQr: VerificarQrUseCase,
  ) {}

  /** La imagen del QR, servida desde el server: la web no abre su CSP a la pasarela. */
  @Get()
  @PermitirTitularInvitado()
  async qr(
    @Param('codigo') codigo: string,
    @TitularDeLaReserva() titularId: number,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<StreamableFile> {
    const imagen = await this.imagenDelQr.ejecutar(titularId, codigo);
    respuesta.set({
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'",
    });
    return new StreamableFile(imagen.contenido, { type: imagen.tipo });
  }

  @Post('verificacion')
  @PermitirTitularInvitado()
  @HttpCode(200)
  @Throttle(LIMITE_DE_VERIFICACIONES)
  verificar(
    @Param('codigo') codigo: string,
    @TitularDeLaReserva() titularId: number,
  ) {
    return this.verificarQr.deLaReserva(titularId, codigo);
  }
}
