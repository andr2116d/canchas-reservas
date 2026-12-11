import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { SolicitudConSesion } from './sesion-de-la-solicitud.decorator';

export const ACEPTA_TITULAR_INVITADO = Symbol('ACEPTA_TITULAR_INVITADO');

/** Habilita el acceso de invitado exclusivamente en la ruta de una reserva con código. */
export const PermitirTitularInvitado = () => SetMetadata(ACEPTA_TITULAR_INVITADO, true);

export const TitularDeLaReserva = createParamDecorator(
  (_: unknown, contexto: ExecutionContext): number | undefined => {
    const { sesion, titularInvitadoId } = contexto.switchToHttp().getRequest<SolicitudConSesion>();
    return titularInvitadoId ?? sesion?.usuarioId;
  },
);
