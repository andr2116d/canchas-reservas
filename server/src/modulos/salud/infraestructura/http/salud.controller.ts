import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Publico } from '../../../sesiones/api-sesiones';

/**
 * Chequeo del balanceador de carga: si responde, la API está en pie. No consulta la base ni
 * devuelve datos internos, y no cuenta para el límite de pedidos por IP.
 */
@Controller('salud')
export class SaludController {
  @Get()
  @Publico()
  @SkipThrottle()
  consultar(): { estado: 'ok' } {
    return { estado: 'ok' };
  }
}
