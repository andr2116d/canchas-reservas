import { Controller, Get, Header, Inject } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Publico } from '../../../sesiones/api-sesiones';
import {
  VERIFICADOR_DE_PERSONAS,
  type VerificadorDePersonas,
} from '../../aplicacion/verificador-de-personas.port';
import { leerLimiteDeDesafios } from '../configuracion-del-desafio';

// Desafíos por minuto desde una IP: alcanza para reintentar, no para acumularlos.
const LIMITE_DE_DESAFIOS = {
  default: { limit: () => leerLimiteDeDesafios(process.env), ttl: 60 * 1000 },
};

/** Desafíos anti-bots para los pedidos públicos que los exigen. */
@Controller('desafios')
export class DesafiosController {
  constructor(
    @Inject(VERIFICADOR_DE_PERSONAS)
    private readonly verificador: VerificadorDePersonas,
  ) {}

  /** Un desafío nuevo, que el navegador resuelve en segundo plano; cada uno sirve una vez. */
  @Get()
  @Publico()
  @Header('Cache-Control', 'no-store')
  @Throttle(LIMITE_DE_DESAFIOS)
  nuevo(): Promise<Record<string, unknown>> {
    return this.verificador.desafio();
  }
}
