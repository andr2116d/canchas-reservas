import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  Publico,
  type SesionValida,
  SesionDeLaSolicitud,
  SesionOpcional,
} from '../../../sesiones/api-sesiones';
import {
  type Constancia,
  RegistrarHojaUseCase,
} from '../../aplicacion/registrar-hoja.use-case';
import { SeguirHojaUseCase } from '../../aplicacion/seguir-hoja.use-case';
import type { VistaDeSeguimiento } from '../../aplicacion/vista-de-seguimiento';
import { HojaDto } from './hoja.dto';
import {
  leerLimiteDeDesafios,
  leerLimiteDeHojas,
  leerLimiteDiarioDeHojas,
} from './limite-de-hojas';
import { SeguimientoDto } from './seguimiento.dto';

// Pocas hojas desde una misma IP (3 por hora y 10 por día por defecto), para frenar envíos
// automatizados: una persona presenta una o dos.
const LIMITE_DE_HOJAS = {
  default: { limit: () => leerLimiteDeHojas(process.env), ttl: 60 * 60 * 1000 },
  diario: {
    limit: () => leerLimiteDiarioDeHojas(process.env),
    ttl: 24 * 60 * 60 * 1000,
  },
};

// Desafíos anti-bots por minuto desde una IP: alcanza para reintentar, no para acumularlos.
const LIMITE_DE_DESAFIOS = {
  default: { limit: () => leerLimiteDeDesafios(process.env), ttl: 60 * 1000 },
};

// Pocos intentos de seguimiento cada 15 minutos desde una IP: el código no se adivina probando.
const LIMITE_DE_SEGUIMIENTOS = {
  default: { limit: 10, ttl: 15 * 60 * 1000 },
};

/** Libro de Reclamaciones virtual: abierto a cualquiera, sin cuenta ni pago. */
@Controller('libro-de-reclamaciones')
export class LibroDeReclamacionesController {
  constructor(
    private readonly registrarHoja: RegistrarHojaUseCase,
    private readonly seguirHoja: SeguirHojaUseCase,
  ) {}

  /** Registra una hoja y devuelve su constancia. Con sesión de jugador, la hoja queda en su cuenta. */
  @Post()
  @SesionOpcional()
  @HttpCode(HttpStatus.CREATED)
  @Throttle(LIMITE_DE_HOJAS)
  registrar(
    @Body() datos: HojaDto,
    @SesionDeLaSolicitud() sesion?: SesionValida,
  ): Promise<Constancia> {
    const { desafio, ...hoja } = datos;
    const titularId = sesion?.rol === 'JUGADOR' ? sesion.usuarioId : null;
    return this.registrarHoja.ejecutar(hoja, titularId, desafio);
  }

  /** Un desafío anti-bots que el navegador resuelve antes de enviar una hoja sin sesión. */
  @Get('desafio')
  @Publico()
  @Header('Cache-Control', 'no-store')
  @Throttle(LIMITE_DE_DESAFIOS)
  desafio(): Promise<Record<string, unknown>> {
    return this.registrarHoja.desafio();
  }

  /** Estado y plazo de una hoja con su número y su código, sin cuenta. */
  @Post('seguimiento')
  @Publico()
  @HttpCode(HttpStatus.OK)
  @Throttle(LIMITE_DE_SEGUIMIENTOS)
  seguir(
    @Body() { numero, codigo }: SeguimientoDto,
  ): Promise<VistaDeSeguimiento> {
    return this.seguirHoja.ejecutar(numero, codigo);
  }
}
