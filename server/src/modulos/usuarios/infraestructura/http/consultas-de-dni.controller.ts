import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Publico } from '../../../sesiones/api-sesiones';
import {
  ConsultarDniUseCase,
  type ResultadoDeLaConsulta,
} from '../../aplicacion/consultar-dni.use-case';
import { ConsultaDeDniDto } from './consulta-de-dni.dto';
import {
  leerLimiteDeConsultasPorIp,
  leerLimiteDiarioDeConsultas,
} from './limites-de-consultas-de-dni';

// Pocas consultas por IP cada hora y un tope diario para todo el server: la web no debe servir
// para averiguar de quién es un DNI.
const LIMITE_DE_CONSULTAS = {
  default: {
    limit: () => leerLimiteDeConsultasPorIp(process.env),
    ttl: 60 * 60 * 1000,
  },
  diario: {
    limit: () => leerLimiteDiarioDeConsultas(process.env),
    ttl: 24 * 60 * 60 * 1000,
    getTracker: () => 'todas-las-consultas-de-dni',
  },
};

/** Nombres y apellidos de un DNI para llenar el registro de jugador. */
@Controller('consultas-de-dni')
export class ConsultasDeDniController {
  constructor(private readonly consultarDni: ConsultarDniUseCase) {}

  @Post()
  @Publico()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle(LIMITE_DE_CONSULTAS)
  consultar(
    @Body() { dni, desafio }: ConsultaDeDniDto,
  ): Promise<ResultadoDeLaConsulta> {
    return this.consultarDni.ejecutar(dni, desafio);
  }
}
