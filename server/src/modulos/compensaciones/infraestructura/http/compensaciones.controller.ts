import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { CobroDto } from '../../../../compartido/infraestructura/http/cobro.dto';
import { idDeRuta } from '../../../../compartido/infraestructura/http/id-de-ruta.pipe';
import { BuscarClienteDto } from '../../../usuarios/api-usuarios';
import {
  RequerirPermiso,
  SesionDeLaSolicitud,
  type SesionValida,
} from '../../../sesiones/api-sesiones';
import { CompensacionNoEncontradaError } from '../../dominio/compensacion-no-encontrada.error';
import {
  ConsultarCompensacionesUseCase,
  HabilitarCreditoUseCase,
  RegistrarDevolucionUseCase,
} from '../../aplicacion/atender-compensacion.use-case';
import {
  AfectadasPorEmergenciaUseCase,
  BuscarReservasDelClienteUseCase,
} from '../../aplicacion/cancelaciones-por-atender.use-case';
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

  @Post('recortes/:id/devoluciones')
  @HttpCode(200)
  registrarDevolucionDeRecorte(
    @Param('id') id: string,
    @Body() entrega: CobroDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.devolver.ejecutarDeRecorte(
      Number(id),
      sesion.usuarioId,
      entrega,
    );
  }

  @Post('ausencias/:id/devoluciones')
  @HttpCode(200)
  registrarDevolucionDeAusencia(
    @Param('id', idDeRuta(() => new CompensacionNoEncontradaError()))
    id: number,
    @Body() entrega: CobroDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ) {
    return this.devolver.ejecutarDeAusencia(id, sesion.usuarioId, entrega);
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

/** Dónde encontrar las reservas por cancelar: las afectadas por una emergencia y las de un cliente. */
@Controller('compensaciones')
@RequerirPermiso('compensaciones:atender')
export class CancelacionesPorAtenderController {
  constructor(
    private readonly afectadas: AfectadasPorEmergenciaUseCase,
    private readonly buscar: BuscarReservasDelClienteUseCase,
  ) {}

  @Get('emergencias')
  porEmergencia() {
    return this.afectadas.ejecutar();
  }

  @Post('clientes')
  @HttpCode(200)
  buscarCliente(@Body() busqueda: BuscarClienteDto) {
    return this.buscar.ejecutar(busqueda);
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
