import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  PermitirTitularInvitado,
  RequerirPermiso,
} from '../../../sesiones/api-sesiones';
import {
  ConsultarRucUseCase,
  type ResultadoDeConsultaDeRuc,
} from '../../aplicacion/consultar-ruc.use-case';
import { ConsultaDeRucDto } from './consulta-de-ruc.dto';
import {
  leerLimiteDeConsultasDeRucPorIp,
  leerLimiteDiarioDeConsultasDeRuc,
} from './limites-de-consultas-de-ruc';

const LIMITE_DE_CONSULTAS = {
  default: {
    limit: () => leerLimiteDeConsultasDeRucPorIp(process.env),
    ttl: 60 * 60 * 1000,
  },
  diario: {
    limit: () => leerLimiteDiarioDeConsultasDeRuc(process.env),
    ttl: 24 * 60 * 60 * 1000,
    getTracker: () => 'todas-las-consultas-de-ruc',
  },
};

/** Consulta razón social y dirección fiscal de un RUC para llenar facturas. */
@Controller()
export class ConsultasDeRucController {
  constructor(private readonly consultarRuc: ConsultarRucUseCase) {}

  @Post('consultas-de-ruc')
  @RequerirPermiso('comprobantes:consultar-ruc')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle(LIMITE_DE_CONSULTAS)
  consultar(
    @Body() { ruc }: ConsultaDeRucDto,
  ): Promise<ResultadoDeConsultaDeRuc> {
    return this.consultarRuc.ejecutar(ruc);
  }

  @Post('reservas/:codigo/consulta-de-ruc')
  @RequerirPermiso('comprobantes:consultar-ruc')
  @PermitirTitularInvitado()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle(LIMITE_DE_CONSULTAS)
  consultarDeReserva(
    @Body() { ruc }: ConsultaDeRucDto,
  ): Promise<ResultadoDeConsultaDeRuc> {
    return this.consultarRuc.ejecutar(ruc);
  }
}
