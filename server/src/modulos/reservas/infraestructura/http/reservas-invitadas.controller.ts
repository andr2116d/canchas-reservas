import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, Req, Res, UnauthorizedException, NotFoundException, Header } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ReglaInvalidaError } from '../../../../compartido/dominio/dominio.error';
import { leerId } from '../../../../compartido/dominio/id';
import { VERIFICADOR_DE_PERSONAS, type VerificadorDePersonas } from '../../../desafios/api-desafios';
import { COOKIE_DE_INVITADO, FORMATO_DE_LA_CLAVE, PrismaAccesosInvitadosAdapter, vencimientoParaGestionar } from '../../../reserva-invitada/api-reserva-invitada';
import { Publico, RequerirPermiso, SesionDeLaSolicitud, type SesionValida } from '../../../sesiones/api-sesiones';
import { ReservarTurnoUseCase, type ReservaSeparada } from '../../aplicacion/reservar-turno.use-case';
import { ResumirReservaUseCase } from '../../aplicacion/resumir-reserva.use-case';
import { AbrirReservaInvitadaDto, PedirCodigoDeInvitadoDto, SepararComoInvitadoDto, VerificarCodigoDeInvitadoDto } from './reserva-invitada.dto';
import { ResumenDeReservaDto } from './reserva.dto';

const LIMITE_DE_CODIGOS = { default: { limit: 10, ttl: 60 * 60_000 } };
const LIMITE_DE_PASOS = { default: { limit: 30, ttl: 60_000 } };

function escribirAcceso(respuesta: Response, clave: string) {
  respuesta.cookie(COOKIE_DE_INVITADO, clave, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
    path: '/', expires: vencimientoParaGestionar(new Date()),
  });
}

function claveDeLaVisita(solicitud: Request) {
  const clave: unknown = solicitud.cookies?.[COOKIE_DE_INVITADO];
  if (typeof clave !== 'string' || !FORMATO_DE_LA_CLAVE.test(clave)) throw new UnauthorizedException();
  return clave;
}

/** Separa un turno sin cuenta después de verificar el correo. */
@Controller('reservas-invitadas')
@Throttle(LIMITE_DE_PASOS)
export class ReservasInvitadasController {
  constructor(
    private readonly accesos: PrismaAccesosInvitadosAdapter,
    private readonly reservar: ReservarTurnoUseCase,
    private readonly resumir: ResumirReservaUseCase,
    @Inject(VERIFICADOR_DE_PERSONAS) private readonly personas: VerificadorDePersonas,
  ) {}

  @Get('resumen')
  @Publico()
  @Header('Cache-Control', 'no-store')
  resumen(@Query() { canchaId, fecha, desde, turnos }: ResumenDeReservaDto) {
    const id = leerId(canchaId);
    if (!id) throw new ReglaInvalidaError({ canchaId: 'Elige una cancha del mapa.' });
    return this.resumir.comoInvitado({ canchaId: id, fecha, desde, turnos: Number(turnos ?? 1) });
  }

  @Post('codigos')
  @HttpCode(202)
  @Publico()
  @Throttle(LIMITE_DE_CODIGOS)
  async pedir(@Body() { correo, desafio }: PedirCodigoDeInvitadoDto) {
    if (!(await this.personas.verificar(desafio))) throw new ReglaInvalidaError({ desafio: 'Vuelve a completar la verificación.' });
    return this.accesos.pedirCodigo(correo);
  }

  @Post('verificacion')
  @HttpCode(204)
  @Publico()
  async verificar(@Body() { id, codigo }: VerificarCodigoDeInvitadoDto, @Res({ passthrough: true }) respuesta: Response) {
    escribirAcceso(respuesta, await this.accesos.verificarCodigo(id, codigo));
  }

  @Post()
  @Publico()
  async separar(@Body() pedido: SepararComoInvitadoDto, @Req() solicitud: Request): Promise<ReservaSeparada> {
    const clave = claveDeLaVisita(solicitud);
    const anterior = await this.separada(clave);
    if (anterior) return anterior;
    try {
      const { nombres, apellidos, fechaNacimiento, celular, versionLegalAceptada, ...turno } = pedido;
      return await this.reservar.comoInvitado({ ...turno, turnos: turno.turnos ?? 1 }, { clave, nombres, apellidos, celular, fechaNacimiento, versionLegalAceptada });
    } catch (error) {
      const separada = await this.separada(clave);
      if (separada) return separada;
      throw error;
    }
  }

  @Post(':codigo/acceso')
  @HttpCode(204)
  @Publico()
  async abrir(@Param('codigo') codigo: string, @Body() { clave }: AbrirReservaInvitadaDto, @Res({ passthrough: true }) respuesta: Response) {
    if (!(await this.accesos.titularAutorizado(clave, codigo))) throw new NotFoundException();
    escribirAcceso(respuesta, clave);
  }

  @Post(':codigo/vinculacion')
  @HttpCode(204)
  @RequerirPermiso('reservas:separar')
  vincular(@Param('codigo') codigo: string, @Req() solicitud: Request, @SesionDeLaSolicitud() sesion: SesionValida) {
    return this.accesos.vincular(claveDeLaVisita(solicitud), codigo, sesion.usuarioId);
  }

  private async separada(clave: string): Promise<ReservaSeparada | undefined> {
    const anterior = await this.accesos.reservaYaSeparada(clave);
    return anterior && { codigo: anterior.codigo, estado: 'PENDIENTE_DE_PAGO', venceEn: anterior.venceEn ?? new Date() };
  }
}
