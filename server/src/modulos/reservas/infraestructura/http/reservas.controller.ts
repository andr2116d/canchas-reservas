import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ReglaInvalidaError } from '../../../../compartido/dominio/dominio.error';
import { leerId } from '../../../../compartido/dominio/id';
import {
  RequerirPermiso,
  PermitirTitularInvitado,
  TitularDeLaReserva,
  type SesionValida,
  SesionDeLaSolicitud,
} from '../../../sesiones/api-sesiones';
import {
  ConsultarMiReservaUseCase,
  type VistaDeMiReserva,
} from '../../aplicacion/consultar-mi-reserva.use-case';
import {
  ListarMisReservasUseCase,
  type MisReservas,
} from '../../aplicacion/listar-mis-reservas.use-case';
import {
  type ReservaSeparada,
  ReservarTurnoUseCase,
} from '../../aplicacion/reservar-turno.use-case';
import {
  type ResumenDeReserva,
  ResumirReservaUseCase,
} from '../../aplicacion/resumir-reserva.use-case';
import {
  MisReservasDto,
  ResumenDeReservaDto,
  SepararTurnoDto,
} from './reserva.dto';

/** El jugador separa un turno del mapa y ve sus reservas. */
@Controller('reservas')
@RequerirPermiso('reservas:separar')
export class ReservasController {
  constructor(
    private readonly resumir: ResumirReservaUseCase,
    private readonly reservar: ReservarTurnoUseCase,
    private readonly consultar: ConsultarMiReservaUseCase,
    private readonly listar: ListarMisReservasUseCase,
  ) {}

  @Get()
  misReservas(
    @Query() consulta: MisReservasDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ): Promise<MisReservas> {
    return this.listar.ejecutar(sesion.usuarioId, consulta);
  }

  @Get('resumen')
  resumen(
    @Query() { canchaId, fecha, desde, turnos }: ResumenDeReservaDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ): Promise<ResumenDeReserva> {
    const id = leerId(canchaId);
    if (id === 0)
      throw new ReglaInvalidaError({ canchaId: 'Elige una cancha del mapa.' });
    return this.resumir.ejecutar(
      { canchaId: id, fecha, desde, turnos: Number(turnos ?? 1) },
      sesion.usuarioId,
    );
  }

  @Post()
  separar(
    @Body() pedido: SepararTurnoDto,
    @SesionDeLaSolicitud() sesion: SesionValida,
  ): Promise<ReservaSeparada> {
    const { canchaId, fecha, desde, turnos, precio, adelanto, adicionales } =
      pedido;
    return this.reservar.ejecutar({
      titularId: sesion.usuarioId,
      canchaId,
      fecha,
      desde,
      turnos: turnos ?? 1,
      precio,
      adelanto,
      adicionales,
    });
  }

  @Get(':codigo')
  @PermitirTitularInvitado()
  ver(
    @Param('codigo') codigo: string,
    @TitularDeLaReserva() titularId: number,
  ): Promise<VistaDeMiReserva> {
    return this.consultar.ejecutar(titularId, codigo);
  }
}
