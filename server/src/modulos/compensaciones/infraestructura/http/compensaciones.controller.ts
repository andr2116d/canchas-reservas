import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CobroDto } from '../../../../compartido/infraestructura/http/cobro.dto';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import {
  ConsultarCompensacionesUseCase,
  HabilitarCreditoUseCase,
  RegistrarDevolucionUseCase,
} from '../../aplicacion/atender-compensacion.use-case';
import { MiCreditoUseCase } from '../../aplicacion/mi-credito.use-case';

/** Recepción y administración atienden lo pendiente por devolver o acreditar. */
@Controller('compensaciones')
@RequerirPermiso('compensaciones:atender')
export class CompensacionesController {
  constructor(
    private readonly consultar: ConsultarCompensacionesUseCase,
    private readonly devolver: RegistrarDevolucionUseCase,
    private readonly acreditar: HabilitarCreditoUseCase,
  ) {}

  @Get()
  pendientes() {
    return this.consultar.pendientes();
  }

  @Post(':codigo/devoluciones')
  @HttpCode(200)
  registrarDevolucion(
    @Param('codigo') codigo: string,
    @Body() entrega: CobroDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.devolver.ejecutar(codigo, sesion.usuarioId, entrega);
  }

  @Post(':codigo/credito')
  @HttpCode(200)
  habilitarCredito(
    @Param('codigo') codigo: string,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.acreditar.ejecutar(codigo, sesion.usuarioId);
  }
}

/** El jugador ve su crédito disponible. */
@Controller('mi-credito')
@RequerirPermiso('reservas:separar')
export class MiCreditoController {
  constructor(private readonly credito: MiCreditoUseCase) {}

  @Get()
  disponible(@SesionDeLaSolicitud() sesion: SesionValida) {
    return this.credito.ejecutar(sesion.usuarioId);
  }
}
