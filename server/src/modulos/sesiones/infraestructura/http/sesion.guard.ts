import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { COOKIE_DE_INVITADO, PrismaAccesosInvitadosAdapter } from '../../../reserva-invitada/api-acceso-invitado';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { ValidarSesionUseCase } from '../../aplicacion/validar-sesion.use-case';
import { puedeAcceder } from '../../dominio/permisos-de-sesion';
import { leerTokenDeSesion } from './cookie-de-sesion';
import { ES_RUTA_PUBLICA } from './publico.decorator';
import { ADJUNTA_SESION_OPCIONAL } from './sesion-opcional.decorator';
import { ACEPTA_TITULAR_INVITADO } from './titular-de-la-reserva.decorator';
import { RequerirPermiso } from './requerir-permiso.decorator';
import type { SolicitudConSesion } from './sesion-de-la-solicitud.decorator';

/** Exige una sesión vigente en toda ruta que no esté marcada con @Publico(). */
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly validarSesion: ValidarSesionUseCase,
    private readonly accesosInvitados: PrismaAccesosInvitadosAdapter,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const esPublica = this.reflector.getAllAndOverride<boolean>(
      ES_RUTA_PUBLICA,
      [contexto.getHandler(), contexto.getClass()],
    );
    const http = contexto.switchToHttp();
    const solicitud = http.getRequest<SolicitudConSesion>();
    if (esPublica) return this.adjuntarSesionOpcional(contexto, solicitud);

    const permiso = this.reflector.getAllAndOverride(RequerirPermiso, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    http.getResponse<Response>().set('Cache-Control', 'no-store');
    if (await this.adjuntarTitularInvitado(contexto, solicitud)) return true;
    const sesion = await this.validarSesion.ejecutar(
      leerTokenDeSesion(solicitud),
      (acceso) =>
        permiso !== 'sesion:consultar' && puedeAcceder(acceso, permiso),
    );
    if (!sesion) throw new UnauthorizedException();
    if (!puedeAcceder(sesion, permiso)) throw new ForbiddenException();
    solicitud.sesion = sesion;
    return true;
  }

  private async adjuntarTitularInvitado(contexto: ExecutionContext, solicitud: SolicitudConSesion) {
    if (!this.reflector.get(ACEPTA_TITULAR_INVITADO, contexto.getHandler())) return false;
    const clave: unknown = solicitud.cookies?.[COOKIE_DE_INVITADO];
    const codigo = solicitud.params.codigo;
    if (typeof clave !== 'string' || typeof codigo !== 'string') return false;
    const titularId = await this.accesosInvitados.titularAutorizado(clave, codigo);
    solicitud.titularInvitadoId = titularId;
    return titularId !== undefined;
  }

  private async adjuntarSesionOpcional(
    contexto: ExecutionContext,
    solicitud: SolicitudConSesion,
  ): Promise<true> {
    const adjunta = this.reflector.getAllAndOverride<boolean>(
      ADJUNTA_SESION_OPCIONAL,
      [contexto.getHandler(), contexto.getClass()],
    );
    if (adjunta) {
      const token = leerTokenDeSesion(solicitud);
      solicitud.sesion = await this.validarSesion.ejecutar(token, () => false);
    }
    return true;
  }
}
