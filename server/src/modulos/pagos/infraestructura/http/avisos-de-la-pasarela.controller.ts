import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Param,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { NoEncontradoError } from '../../../../compartido/dominio/dominio.error';
import { Publico } from '../../../sesiones/api-sesiones';
import { VerificarQrUseCase } from '../../aplicacion/verificar-qr.use-case';
import {
  claveDelAvisoValida,
  ordenDelEvento,
} from '../pasarela/culqi/evento-de-culqi';

export const CLAVE_DEL_AVISO = Symbol('CLAVE_DEL_AVISO');

const LIMITE_DE_AVISOS = { default: { limit: 60, ttl: 60 * 1000 } };

/**
 * Recibe el aviso de Culqi cuando una orden con QR cambia de estado. La dirección lleva una clave
 * secreta; del aviso solo se toma el código de la orden y su estado se pregunta a Culqi.
 */
@Controller('pagos/avisos')
@Publico()
export class AvisosDeLaPasarelaController {
  constructor(
    private readonly verificar: VerificarQrUseCase,
    @Inject(CLAVE_DEL_AVISO) private readonly clave: string | null,
  ) {}

  @Post(':clave')
  @HttpCode(200)
  @Throttle(LIMITE_DE_AVISOS)
  async recibir(@Param('clave') clave: string, @Body() cuerpo: unknown) {
    if (!claveDelAvisoValida(this.clave, clave))
      throw new NoEncontradoError('No existe.');
    const orden = ordenDelEvento(cuerpo);
    if (orden) await this.verificar.deLaOrden(orden);
    return { recibido: true };
  }
}
