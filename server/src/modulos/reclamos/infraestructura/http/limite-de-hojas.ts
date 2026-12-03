import {
  type Entorno,
  leerEntero,
} from '../../../../compartido/infraestructura/configuracion/configuracion';

/** Hojas por hora desde una IP; 3 si no se configura. Una persona presenta una o dos. */
export function leerLimiteDeHojas(entorno: Entorno): number {
  return leerEntero(entorno, 'LIMITE_HOJAS_POR_HORA', 3);
}

/** Desafíos anti-bots por minuto desde una IP; 20 si no se configura. Alcanza para reintentar. */
export function leerLimiteDeDesafios(entorno: Entorno): number {
  return leerEntero(entorno, 'LIMITE_DESAFIOS_POR_MINUTO', 20);
}

/** Hojas por día desde una IP; 10 si no se configura. */
export function leerLimiteDiarioDeHojas(entorno: Entorno): number {
  return leerEntero(entorno, 'LIMITE_HOJAS_POR_DIA', 10);
}
