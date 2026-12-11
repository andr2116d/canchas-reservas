import type { Cifrador } from '../../../compartido/aplicacion/cifrador.port';

export const CONTEXTO_DEL_CORREO = 'solicitud_de_reserva_invitada.correo';
export const FORMATO_DE_LA_CLAVE = /^[A-Za-z0-9_-]{43}$/;
export const COOKIE_DE_INVITADO = 'reserva_invitada';

export const hashDelAcceso = (cifrador: Cifrador, clave: string) =>
  cifrador.hashParaBuscar(`reserva-invitada:acceso:${clave}`);
