import {
  type Entorno,
  leerEntero,
} from '../../../compartido/infraestructura/configuracion/configuracion';

/**
 * Vueltas de PBKDF2 de cada intento del desafío; 1000 si no se configura (1 a 2 segundos en un
 * celular). Las pruebas lo bajan para no esperar.
 */
export function leerCostoDelDesafio(entorno: Entorno): number {
  return leerEntero(entorno, 'COSTO_DEL_DESAFIO', 1000);
}

/** Desafíos anti-bots por minuto desde una IP; 20 si no se configura. Alcanza para reintentar. */
export function leerLimiteDeDesafios(entorno: Entorno): number {
  return leerEntero(entorno, 'LIMITE_DESAFIOS_POR_MINUTO', 20);
}
