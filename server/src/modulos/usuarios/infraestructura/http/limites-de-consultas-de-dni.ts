import {
  type Entorno,
  leerEntero,
} from '../../../../compartido/infraestructura/configuracion/configuracion';

/** Consultas por hora desde una IP; 10 si no se configura. Alcanza para corregir un DNI. */
export function leerLimiteDeConsultasPorIp(entorno: Entorno): number {
  return leerEntero(entorno, 'LIMITE_CONSULTAS_DE_DNI_POR_HORA', 10);
}

/** Consultas por día de todo el server; 200 si no se configura. Cuida el cupo del token. */
export function leerLimiteDiarioDeConsultas(entorno: Entorno): number {
  return leerEntero(entorno, 'LIMITE_CONSULTAS_DE_DNI_POR_DIA', 200);
}
