import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { Throttle, ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { Publico } from '../../../sesiones/api-sesiones';
import { CambiarConEnlaceUseCase } from '../../aplicacion/cambiar-con-enlace.use-case';
import { PedirRecuperacionUseCase } from '../../aplicacion/pedir-recuperacion.use-case';
import { MENSAJE_DE_PEDIDO_RECIBIDO } from '../../dominio/enlace-de-recuperacion';
import {
  LIMITE_DE_RECUPERACIONES_POR_IP,
  LimiteDeRecuperaciones,
} from './limite-de-recuperaciones';
import { CambiarConEnlaceDto, PedirRecuperacionDto } from './recuperacion.dto';
import { LIMITE_DE_INICIOS_POR_IP } from './limite-de-inicios';

// Todo pedido tarda al menos esto, exista o no la cuenta: el correo sale aparte, por la bandeja
// de salida, y lo que cambia entre un caso y otro no debe notarse desde fuera.
const DURACION_MINIMA_DEL_PEDIDO_EN_MS = 400;

function esperar(milisegundos: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, milisegundos));
}

@Controller('recuperaciones')
export class RecuperacionController {
  constructor(
    private readonly pedirRecuperacion: PedirRecuperacionUseCase,
    private readonly cambiarConEnlace: CambiarConEnlaceUseCase,
    private readonly limite: LimiteDeRecuperaciones,
  ) {}

  @Post('pedido')
  @Publico()
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE_DE_RECUPERACIONES_POR_IP)
  @Header('Cache-Control', 'no-store')
  async pedir(
    @Body() datos: PedirRecuperacionDto,
    @Res({ passthrough: true }) respuesta: Response,
  ): Promise<{ mensaje: string }> {
    const inicio = Date.now();
    const espera = this.limite.registrar(datos.correo);
    if (espera) {
      respuesta.set('Retry-After', String(espera));
      throw new ThrottlerException();
    }
    await this.pedirRecuperacion.ejecutar(datos.correo);
    await esperar(DURACION_MINIMA_DEL_PEDIDO_EN_MS - (Date.now() - inicio));
    return { mensaje: MENSAJE_DE_PEDIDO_RECIBIDO };
  }

  // Mismo límite por IP que los demás cambios de contraseña.
  @Post('cambio')
  @Publico()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(LIMITE_DE_INICIOS_POR_IP)
  @Header('Cache-Control', 'no-store')
  async cambiar(@Body() datos: CambiarConEnlaceDto): Promise<void> {
    await this.cambiarConEnlace.ejecutar(datos.codigo, datos.contrasena);
  }
}
